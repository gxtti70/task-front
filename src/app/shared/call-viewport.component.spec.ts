import { TestBed, ComponentFixture } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LucideAngularModule, Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-angular';
import { CallViewportComponent } from './call-viewport.component';
import { CallService } from '../core/services/call.service';
import { AuthService } from '../core/services/auth.service';
import { CallSnapshot } from '../core/models';

const FOTO = 'data:image/png;base64,AAA';

function activeCall(overrides: Partial<CallSnapshot> = {}): CallSnapshot {
  return {
    id: 'call-1',
    channelId: 'chan-1',
    callerId: 'user-peer',
    calleeId: 'user-me',
    state: 'ACTIVE',
    endReason: null,
    seq: 1,
    createdAt: '2026-11-23T10:00:00',
    ...overrides
  };
}

describe('CallViewportComponent', () => {
  let fixture: ComponentFixture<CallViewportComponent>;
  let calls: CallService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CallViewportComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        importProvidersFrom(LucideAngularModule.pick({ Phone, PhoneOff, Mic, MicOff, Video, VideoOff }))
      ]
    });
    fixture = TestBed.createComponent(CallViewportComponent);
    fixture.detectChanges();
    calls = TestBed.inject(CallService);
    http = TestBed.inject(HttpTestingController);

    // Sesión iniciada como la persona llamada.
    const auth = TestBed.inject(AuthService);
    auth.loadProfile().subscribe({ error: () => { /* lo comprueba la prueba */ } });
    http.expectOne('/api/auth/me')
      .flush({ id: 'user-me', email: 'me@example.test', fullName: 'Usuario de Prueba', role: 'DEVELOPER' });
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  /** Pone en marcha una videollamada activa sin pista de vídeo remoto. */
  function startVideoCall(): void {
    calls.call.set(activeCall());
    calls.videoCall.set(true);
    fixture.detectChanges();
    http.expectOne('/api/users/user-peer')
      .flush({ id: 'user-peer', fullName: 'Persona de Prueba', avatarData: FOTO });
    fixture.detectChanges();
  }

  it('muestra la foto del otro extremo cuando no hay vídeo remoto', () => {
    startVideoCall();

    const photo = fixture.nativeElement.querySelector('.call-stage-placeholder img') as HTMLImageElement | null;
    expect(photo?.getAttribute('src')).toBe(FOTO);
    // El vídeo sigue en el DOM (tapado por la foto) para no perder el stream.
    expect(fixture.nativeElement.querySelector('video.call-remote-video')).not.toBeNull();
  });

  it('muestra las iniciales cuando el otro extremo no tiene foto', () => {
    calls.call.set(activeCall());
    calls.videoCall.set(true);
    fixture.detectChanges();
    http.expectOne('/api/users/user-peer')
      .flush({ id: 'user-peer', fullName: 'Persona de Prueba', avatarData: null });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.call-stage-placeholder img')).toBeNull();
    // Sin foto toca el avatar con iniciales (nombre de reserva de la llamada).
    expect(fixture.nativeElement.querySelector('.call-stage-placeholder .call-ring-avatar')?.textContent?.trim())
      .toBe('LE');
  });

  it('muestra la foto también en la tarjeta de llamada entrante', () => {
    calls.call.set(activeCall({ state: 'RINGING' }));
    fixture.detectChanges();
    http.expectOne('/api/users/user-peer')
      .flush({ id: 'user-peer', fullName: 'Persona de Prueba', avatarData: FOTO });
    fixture.detectChanges();

    const photo = fixture.nativeElement.querySelector('.call-ring-card img') as HTMLImageElement | null;
    expect(photo?.getAttribute('src')).toBe(FOTO);
  });

  it('muestra la foto en la cabecera de una llamada de voz', () => {
    calls.call.set(activeCall());
    fixture.detectChanges();
    http.expectOne('/api/users/user-peer')
      .flush({ id: 'user-peer', fullName: 'Persona de Prueba', avatarData: FOTO });
    fixture.detectChanges();

    const photo = fixture.nativeElement.querySelector('.call-stage-voice img') as HTMLImageElement | null;
    expect(photo?.getAttribute('src')).toBe(FOTO);
    expect(fixture.nativeElement.querySelector('.call-stage-video')).toBeNull();
  });

  it('limpia la llamada y la foto al colgar', () => {
    startVideoCall();

    calls.call.set(null);
    calls.videoCall.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.call-stage')).toBeNull();
    expect(fixture.nativeElement.querySelector('.call-ring-card')).toBeNull();
  });
});
