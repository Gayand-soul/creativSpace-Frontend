import { Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { User } from '../models/user.model';
import { tap, catchError } from 'rxjs/operators';
import { throwError, Observable } from 'rxjs';
import { environment } from '../../environments/environment';  // 🔥 Importera environment

@Injectable({
  providedIn: 'root'
})

export class AuthService {
  // 🔥 ANVÄND ENVIRONMENT FÖR API-URL
  private apiUrl = environment.apiUrl + '/auth';  // ← ÄNDRAD!
  private tokenKey = 'auth_token';
  private userKey = 'current_user';

  // Angular signal för reaktiv användare
  private _currentUser = signal<User | null>(null);

  constructor(
    private router: Router,
    private http: HttpClient
  ) {
    // 🔥🔥🔥 DEBUG - VISA MILJÖINFORMATION 🔥🔥🔥
    console.log('🔧 Environment:', environment.production ? '🚀 PRODUCTION' : '💻 DEVELOPMENT');
    console.log('📡 API URL:', environment.apiUrl);
    console.log('🔑 Auth URL:', this.apiUrl);
    
    this.loadStoredUser(); // Ladda användare från localStorage vid start
  }

  // ======================
  // Publika getters
  // ======================
  
  currentUser() {
    return this._currentUser();
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  // ======================
  // API-anrop
  // ======================

  /**
   * Login - anropar backend /auth/login
   */
  login(email: string, password: string): Observable<any> {
    console.log('🔐 Login request till:', `${this.apiUrl}/login`);  // Debug
    
    return this.http.post<{ token: string; user: User }>(
      `${this.apiUrl}/login`,
      { email, password }
    ).pipe(
      tap(response => {
        // Spara token och användare
        localStorage.setItem(this.tokenKey, response.token);
        localStorage.setItem(this.userKey, JSON.stringify(response.user));
        this._currentUser.set(response.user);
        
        console.log('✅ Inloggning lyckades:', response.user);
        console.log('📍 Environment:', environment.production ? 'PROD' : 'DEV');
        
        // Navigera baserat på roll
        if (response.user.role === 'admin') {
          this.router.navigate(['/admin']);
        } else {
          this.router.navigate(['/bookings']);
        }
      }),
      catchError(error => {
        console.error('❌ Inloggning misslyckades:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Register - anropar backend /auth/register
   */
  register(userData: {
    email: string;
    password: string;
    name: string;
    phone?: string;
    role?: string;
  }): Observable<any> {
    console.log('📝 Register request till:', `${this.apiUrl}/register`);  // Debug
    
    return this.http.post<{ token: string; user: User }>(
      `${this.apiUrl}/register`,
      userData
    ).pipe(
      tap(response => {
        // Spara token och användare (automatisk inloggning efter registrering)
        localStorage.setItem(this.tokenKey, response.token);
        localStorage.setItem(this.userKey, JSON.stringify(response.user));
        this._currentUser.set(response.user);
        
        console.log('✅ Registrering lyckades:', response.user);
        console.log('📍 Environment:', environment.production ? 'PROD' : 'DEV');
        
        this.router.navigate(['/bookings']);
      }),
      catchError(error => {
        console.error('❌ Registrering misslyckades:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Logout - rensar lokal data
   */
  logout() {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this._currentUser.set(null);
    this.router.navigate(['/']);
    console.log('✅ Utloggad');
  }

  /**
   * Hämta aktuell användare från backend 
   */
  fetchCurrentUser(): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/me`).pipe(
      tap(user => {
        localStorage.setItem(this.userKey, JSON.stringify(user));
        this._currentUser.set(user);
      }),
      catchError(error => {
        console.error('❌ Kunde inte hämta användare:', error);
        this.logout(); // Logga ut om token är ogiltig
        return throwError(() => error);
      })
    );
  }

  // ======================
  // Privata hjälpmetoder
  // ======================

  /**
   * Ladda sparad användare från localStorage
   */
  private loadStoredUser() {
    const storedUser = localStorage.getItem(this.userKey);
    if (storedUser) {
      try {
        const user = JSON.parse(storedUser);
        this._currentUser.set(user);
        console.log('👤 Laddade sparad användare:', user.email);
      } catch (e) {
        console.error('Kunde inte läsa sparad användare');
        localStorage.removeItem(this.userKey);
      }
    }
  }
}