import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideAngularModule } from 'lucide-angular';
import { CallService } from '../core/services/call.service';
import { ChatService } from '../core/services/chat.service';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { UserDirectoryService } from '../core/services/user-directory.service';
import { FocusTrapDirective } from './directives/focus-trap.directive';

/** Tamaño del muestreo de luminancia (barato: 16x9 píxeles). */
const LUMA_WIDTH = 16;
const LUMA_HEIGHT = 9;
/** Por debajo de esta media (0-255) el fotograma se considera negro. */
const BLACK_FRAME_LUMA = 6;
/** Fotogramas negros seguidos necesarios para dar la cámara por apagada. */
const BLACK_FRAME_SAMPLES = 2;

/**
 * Vista global de llamadas: tarjeta de llamada entrante y panel de llamada en
 * curso, montada en la raíz de la aplicación (patrón de los avisos de mensajes)
 * para que una llamada entrante se muestre en cualquier pantalla del dashboard.
 *
 * <p>Cuando uno de los dos no tiene la cámara encendida no se deja el hueco en
 * negro: se muestra la foto de perfil (y, si no tiene, sus iniciales).
 */
@Component({
  selector: 'app-call-viewport',
  standalone: true,
  imports: [LucideAngularModule, FocusTrapDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './call-viewport.component.html'
})
export class CallViewportComponent {
  readonly calls = inject(CallService);
  private readonly chat = inject(ChatService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly directory = inject(UserDirectoryService);
  private readonly destroyRef = inject(DestroyRef);

  /** Reloj para el contador de duración de la llamada. */
  readonly now = signal(Date.now());
  private readonly activeSince = signal(0);
  private discoveryTimer: ReturnType<typeof setInterval> | null = null;

  /** Foto de perfil del otro extremo (null si no tiene: se usan las iniciales). */
  readonly peerAvatar = signal<string | null>(null);
  /** La otra persona tiene la cámara apagada (detectada por fotogramas negros). */
  readonly remoteCameraOff = signal(false);
  private blackFrames = 0;
  private canvas: HTMLCanvasElement | null = null;
  private readonly avatarCache = new Map<string, string | null>();

  private readonly remoteVideo = viewChild<ElementRef<HTMLVideoElement>>('remoteVideo');
  private readonly localVideo = viewChild<ElementRef<HTMLVideoElement>>('localVideo');

  /** Mi propia foto de perfil (vídeo propio cuando la cámara está apagada). */
  readonly myAvatar = computed(() => {
    const user = this.auth.currentUser();
    return user?.avatarUrl || user?.avatarData || null;
  });

  /** Mis iniciales, cuando no hay foto de perfil propia. */
  readonly myInitials = computed(() => {
    const user = this.auth.currentUser();
    return this.initials(user?.name || user?.fullName || 'Tú');
  });

  /** Verdadero cuando en el área grande toca mostrar la foto en vez de vídeo. */
  readonly showRemotePhoto = computed(() =>
    !this.calls.remoteStream() || !this.calls.hasRemoteVideo() || this.remoteCameraOff());

  /** Nombre visible de la contraparte de la llamada. */
  readonly peerName = computed(() => {
    const call = this.calls.call();
    if (!call) return 'Conversación';
    const channel = this.chat.channels().find(item => item.id === call.channelId);
    if (channel) return channel.otherUserName || channel.name || 'Conversación';
    const self = this.auth.currentUser()?.id ?? '';
    if (call.calleeId === self) return 'Llamada entrante';
    return this.calls.videoCall() ? 'Videollamada' : 'Llamada de voz';
  });

  readonly statusLabel = computed(() => {
    const call = this.calls.call();
    if (!call) return '';
    if (call.state === 'RINGING') return this.calls.isCallee() ? 'Te está llamando…' : 'Llamando…';
    if (call.state === 'ACTIVE') return this.calls.remoteStream() ? 'En llamada' : 'Conectando…';
    return 'Finalizada';
  });

  readonly durationLabel = computed(() => {
    if (this.calls.call()?.state !== 'ACTIVE' || !this.activeSince()) return '';
    const seconds = Math.max(0, Math.floor((this.now() - this.activeSince()) / 1000));
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
  });

  constructor() {
    // Marca cuándo empezó la llamada activa para medir la duración.
    effect(() => {
      const active = this.calls.call()?.state === 'ACTIVE';
      if (active && !this.activeSince()) this.activeSince.set(Date.now());
      else if (!active && this.activeSince()) this.activeSince.set(0);
    });
    // Los streams no se enlazan con [srcObject]: se asignan de forma imperativa.
    effect(() => this.attach(this.remoteVideo(), this.calls.remoteStream(), false));
    effect(() => this.attach(this.localVideo(), this.calls.localStream(), true));
    // Foto del otro extremo: solo hace falta una petición por persona y llamada.
    effect(() => this.loadPeerAvatar());

    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(event => {
      if (event.urlAfterRedirects.startsWith('/dashboard')) this.startDiscovery();
      else this.stopDiscovery();
    });
    if (this.router.url.startsWith('/dashboard')) this.startDiscovery();

    const ticker = setInterval(() => {
      if (this.calls.call()?.state === 'ACTIVE') this.now.set(Date.now());
      this.checkRemoteCamera();
    }, 1000);
    this.destroyRef.onDestroy(() => {
      this.stopDiscovery();
      clearInterval(ticker);
    });
  }

  initials(name: string): string {
    return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'TM';
  }

  accept(): void {
    if (this.calls.starting()) return;
    this.calls.acceptCall().subscribe({
      error: error => this.toast.errorFor(error, 'No se pudo aceptar la llamada.')
    });
  }

  decline(): void {
    this.calls.declineCall();
  }

  hangUp(): void {
    this.calls.hangUp();
  }

  /** Carga (una sola vez por persona) la foto del otro extremo de la llamada. */
  private loadPeerAvatar(): void {
    const call = this.calls.call();
    if (!call) {
      this.peerAvatar.set(null);
      return;
    }
    const self = this.auth.currentUser()?.id ?? '';
    const peerId = call.callerId === self ? call.calleeId : call.callerId;
    if (!peerId) return;
    const cached = this.avatarCache.get(peerId);
    if (cached !== undefined) {
      this.peerAvatar.set(cached);
      return;
    }
    this.directory.getAvatar(peerId).subscribe({
      next: profile => {
        this.avatarCache.set(peerId, profile.avatarData);
        if (this.calls.call()?.id === call.id) this.peerAvatar.set(profile.avatarData);
      },
      error: () => { /* sin foto: la interfaz se queda con las iniciales */ }
    });
  }

  /**
   * Vigila el vídeo remoto: cuando la otra persona apaga la cámara el
   * navegador sigue enviando fotogramas negros, así que se mide su luminancia
   * y, si seguidos están a negro, se pasa a mostrar su foto.
   */
  private checkRemoteCamera(): void {
    const video = this.remoteVideo()?.nativeElement;
    const watchable = this.calls.call()?.state === 'ACTIVE'
      && this.calls.videoCall()
      && this.calls.hasRemoteVideo()
      && !!video
      && video.readyState >= 2;

    if (!watchable) {
      // Sin llamada o sin pista de vídeo: se limpia la bandera para que no se
      // quede la foto visible cuando vuelva a haber imagen.
      if (this.calls.call()?.state !== 'ACTIVE' || !this.calls.hasRemoteVideo()) {
        this.blackFrames = 0;
        this.remoteCameraOff.set(false);
      }
      return;
    }

    const luma = this.sampleLuma(video);
    if (luma === null) return;
    this.blackFrames = luma < BLACK_FRAME_LUMA ? this.blackFrames + 1 : 0;
    this.remoteCameraOff.set(this.blackFrames >= BLACK_FRAME_SAMPLES);
  }

  /** Luminancia media (0-255) del fotograma actual, o null si no se puede. */
  private sampleLuma(video: HTMLVideoElement): number | null {
    try {
      if (!this.canvas) this.canvas = document.createElement('canvas');
      this.canvas.width = LUMA_WIDTH;
      this.canvas.height = LUMA_HEIGHT;
      const context = this.canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return null;
      context.drawImage(video, 0, 0, LUMA_WIDTH, LUMA_HEIGHT);
      const pixels = context.getImageData(0, 0, LUMA_WIDTH, LUMA_HEIGHT).data;
      let total = 0;
      for (let index = 0; index < pixels.length; index += 4) {
        total += (pixels[index] + pixels[index + 1] + pixels[index + 2]) / 3;
      }
      return total / (pixels.length / 4);
    } catch {
      return null; // canvas no disponible (entorno de pruebas) o fotograma ilegible
    }
  }

  private startDiscovery(): void {
    if (this.discoveryTimer) return;
    this.calls.refreshActive();
    this.discoveryTimer = setInterval(() => {
      if (document.visibilityState === 'visible') this.calls.refreshActive();
    }, this.calls.activePollIntervalMs);
  }

  private stopDiscovery(): void {
    if (this.discoveryTimer) clearInterval(this.discoveryTimer);
    this.discoveryTimer = null;
  }

  private attach(reference: ElementRef<HTMLVideoElement> | undefined, stream: MediaStream | null, muted: boolean): void {
    const video = reference?.nativeElement;
    if (!video) return;
    video.muted = muted; // el vídeo propio nunca reproduce audio (evita eco)
    if (video.srcObject === stream) return;
    video.srcObject = stream;
    if (stream) video.play().catch(() => { /* reproducción automática bloqueada: el usuario ya interactuó */ });
  }
}
