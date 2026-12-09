import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { User, UserAvatar } from '../models';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class UserDirectoryService {
  private http = inject(HttpClient);
  getActiveUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${environment.apiUrl}/users`);
  }

  /**
   * Foto de perfil real de un usuario (la que ha subido). El listado anterior
   * solo devuelve un avatar generado con las iniciales: para ver la foto hace
   * falta este endpoint, que es el que usa la videollamada cuando alguien no
   * tiene la cámara encendida.
   */
  getAvatar(userId: string): Observable<UserAvatar> {
    return this.http.get<UserAvatar>(`${environment.apiUrl}/users/${userId}`);
  }
}
