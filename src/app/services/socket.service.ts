
import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})

export class SocketService {

  private socket: Socket | null = null;  // Tillåt null för säkerhet

  constructor() {
    this.connect();
  }

  private connect() {
    
    
    // Använd samma URL som min backend
    this.socket = io(environment.socketUrl, {
      withCredentials: true,  // Viktigt för att skicka cookies/auth
      transports: ['polling','websocket'], // Force WebSocket transport
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    });

    // Debug connection events
    this.socket.on('connect', () => {
      console.log('📡 Socket connected:', this.socket?.id);
    });
    this.socket.on('disconnect', () => {
      console.log('📡 Socket disconnected');
    });

    this.socket.on('connect_error', (error) => {
      console.log('📡 Socket connection error:', error);
    });

    // Du kan lägga till individuella listeners här om du vill
    this.setupEventListeners();
  
  }

  // In socket.service.ts, add this method:
    isConnected(): boolean {
    return this.socket?.connected || false;
  }

    // Also add an observable for connection status changes (optional but useful)
  onConnectionChange(): Observable<boolean> {
    return new Observable<boolean>(observer => {
      if (!this.socket) {
        observer.next(false);
        return;
      }
      
      this.socket.on('connect', () => observer.next(true));
      this.socket.on('disconnect', () => observer.next(false));
      
      // Return initial status
      observer.next(this.socket.connected);
    });
  }

  private setupEventListeners() {
    if (!this.socket) return;

    // Lyssna på specifika events för debugging
    this.socket.on('booking-created', (data) => {
      console.log('📡 Event: booking-created', data);
    });

    this.socket.on('booking-updated', (data) => {
      console.log('📡 Event: booking-updated', data);
    });

    this.socket.on('booking-deleted', (data) => {
      console.log('📡 Event: booking-deleted', data);
    });

    this.socket.on('equipment-updated', (data) => {
      console.log('📡 Event: equipment-updated', data);
    });
  }


   // ========== EQUIPMENT EVENTS ==========
  
  // Din befintliga metod (behåll)
  onEquipmentUpdate(): Observable<any> {
    return new Observable(observer => {
       if (!this.socket) return;
      this.socket.on('equipment-updated', data => {
        observer.next(data);
      });
    });
  }

  // Ny: när utrustning skapas
  onEquipmentCreated(): Observable<any> {
    return new Observable(observer => {
      if (!this.socket) return;
      this.socket.on('equipment-created', data => {
        observer.next(data);
      });
    });
  }

  // Ny: när utrustning tas bort
  onEquipmentDeleted(): Observable<any> {
    return new Observable(observer => {
      if (!this.socket) return;
      this.socket.on('equipment-deleted', data => {
        observer.next(data);
      });
    });
  }

  // ========== BOOKING EVENTS ==========

  // Ny bokning skapad
  onBookingCreated(): Observable<any> {
    return new Observable(observer => {
      if (!this.socket) return;
      this.socket.on('booking-created', data => {
        observer.next(data);
      });
    });
  }

  // Bokning uppdaterad (statusändring)
  onBookingUpdated(): Observable<any> {
    return new Observable(observer => {
      if (!this.socket) return;
      this.socket.on('booking-updated', data => {
        observer.next(data);
      });
    });
  }

  // Bokning borttagen
  onBookingDeleted(): Observable<any> {
    return new Observable(observer => {
      if (!this.socket) return;
      this.socket.on('booking-deleted', data => {
        observer.next(data);
      });
    });
  }

  // ========== STUDIO EVENTS ==========

  // Studio uppdaterad
  onStudioUpdated(): Observable<any> {
    return new Observable(observer => {
      if (!this.socket) return;
      this.socket.on('studio-updated', data => {
        observer.next(data);
      });
    });
  }

  // Studio skapad
  onStudioCreated(): Observable<any> {
    return new Observable(observer => {
      if (!this.socket) return;
      this.socket.on('studio-created', data => {
        observer.next(data);
      });
    });
  }

  // Studio borttagen
  onStudioDeleted(): Observable<any> {
    return new Observable(observer => {
      if (!this.socket) return;
      this.socket.on('studio-deleted', data => {
        observer.next(data);
      });
    });
  }

  // ========== GENERIC METOD ==========

  // Lyssna på valfritt event (om du behöver)
  onEvent(eventName: string): Observable<any> {
    return new Observable(observer => {
      if (!this.socket) return;
      this.socket.on(eventName, data => {
        observer.next(data);
      });
    });
  }

  // Koppla från socket (använd vid ngOnDestroy i app.component)
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
    }
  }


}
