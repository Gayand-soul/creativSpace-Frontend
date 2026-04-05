
// src/app/services/booking.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { MyBookings } from '../pages/my-bookings/my-bookings';



export interface StudioBooking {
  booking_id: string;
  studio_id: string;
  studio_name: string;
  start_time: string;
  end_time: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  total_price: number;
  price_per_hour_sek: number;
  price_per_hour_eur: number;
  created_at: string;
  createdAt?: string;
  duration_hours: number;
  booking_type: 'studio';
  
}

export interface EquipmentBooking {
  booking_id: string;
  equipment_id: string;
  equipment_name: string;
  start_time: string;
  end_time: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'picked_up' | 'returned';
  total_price: number;
  quantity: number;
  created_at: string;
  createdAt?: string;
  duration_hours: number;
  booking_type: 'equipment';
  items?: Array<{
    equipment_id: string;
    name: string;
    quantity: number;
  }>;
}

//för Mina Sidor - bookings
export interface MyBooking {
  bookingId: string;
  startDate: string;
  endDate: string;
  status: string;
  totalPrice: number;
  booking_type: 'equipment' | 'studio';
    items: {
    name: string;
    quantity: number;
    pricePerDay?: number;   // for equipment
  }[];
   resource_name?: string;
   createdAt?: string;    //NY
  created_at?: string;
  // For studio bookings we might not have items in the same format, but we'll handle it
  
}


export type Booking = StudioBooking | EquipmentBooking;

export interface CreateStudioBookingDto {
  start_time: string;
  end_time: string;
}

export interface CreateEquipmentBookingDto {
  start_time: string;
  end_time: string;
  quantity?: number;
}

@Injectable({
  providedIn: 'root'
})

export class BookingService {
   private apiUrl = environment.apiUrl;  // Bas-URL från environment

  constructor(private http: HttpClient) {
    // 🔥🔥🔥 DEBUG - VISA MILJÖINFORMATION 🔥🔥🔥
    console.log('🔧 BookingService - Environment:', environment.production ? '🚀 PRODUCTION' : '💻 DEVELOPMENT');
    console.log('📡 BookingService - API URL:', this.apiUrl);
    console.log('📡 BookingService - Full URL:', this.apiUrl + '/bookings');
  }

  // ======================
  // 📍 ALLMÄNNA BOKNINGAR
  // ======================

  /**
   * GET /bookings
   * Hämta alla bokningar (admin) eller filtrerade
   */
  getAllBookings(params?: {
    type?: 'studio' | 'equipment';
    user_id?: string;
    status?: string;
  }): Observable<Booking[]> {
    let url = `${this.apiUrl}/bookings`;
    
    if (params) {
      const queryParams = new URLSearchParams();
      if (params.type) queryParams.set('type', params.type);
      if (params.user_id) queryParams.set('user_id', params.user_id);
      if (params.status) queryParams.set('status', params.status);
      
      const queryString = queryParams.toString();
      if (queryString) url += `?${queryString}`;
    }
    
    return this.http.get<Booking[]>(url);
  }

  /**
   * GET /bookings/:id
   * Hämta en specifik bokning
   */
  getBookingById(id: string): Observable<Booking> {
    return this.http.get<Booking>(`${this.apiUrl}/bookings/${id}`);
  }

  /**
   * PATCH /bookings/:id/status
   * Uppdatera status på en bokning (admin)
   */
  updateBookingStatus(id: string, status: string): Observable<Booking> {
    return this.http.patch<Booking>(`${this.apiUrl}/bookings/${id}/status`, { status });
  }

  /**
   * DELETE /bookings/:id
   * Ta bort en bokning (admin)
   */
  deleteBooking(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/bookings/${id}`);
  }

  // ======================
  // 📍 STUDIO-BOKNINGAR
  // ======================

  /**
   * POST /studios/:id/bookings
   * Boka en studio
   */
  createStudioBooking(
    studioId: string, 
    data: CreateStudioBookingDto
  ): Observable<any> {
    return this.http.post(
      `${this.apiUrl}/studios/${studioId}/bookings`, 
      data
    );
  }

  /**
   * GET /studios/:id/bookings
   * Hämta bokningar för en specifik studio
   */
  getStudioBookings(studioId: string): Observable<StudioBooking[]> {
    return this.http.get<StudioBooking[]>(
      `${this.apiUrl}/studios/${studioId}/bookings`
    ).pipe(
      map(bookings => bookings.map(booking => ({
        ...booking,
        total_price: Number(booking.total_price),
        price_per_hour_sek: Number(booking.price_per_hour_sek),
        price_per_hour_eur: Number(booking.price_per_hour_eur)
      })))
    );
  }

  // ======================
  // EQUIPMENT-BOKNINGAR
  // ======================

  /**
   * POST /equipment/:id/bookings
   * Boka utrustning
   */
  createEquipmentBooking(
    equipmentId: string,
    data: CreateEquipmentBookingDto
  ): Observable<any> {
    return this.http.post(
      `${this.apiUrl}/equipment/${equipmentId}/bookings`,
      data
    );
  }

  /**
   * GET /equipment/:id/bookings
   * Hämta bokningar för en specifik utrustning
   */
  getEquipmentBookings(equipmentId: string): Observable<EquipmentBooking[]> {
    return this.http.get<EquipmentBooking[]>(
      `${this.apiUrl}/equipment/${equipmentId}/bookings`
    ).pipe(
      map(bookings => bookings.map(booking => ({
        ...booking,
        total_price: Number(booking.total_price)
      })))
    );
  }

  // ======================
  // HJÄLPMETODER
  // ======================

  /**
   * Formatera tid för visning
   */
  formatBookingTime(dateString: string): string {
    return new Date(dateString).toLocaleString('sv-SE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Beräkna totalpris för visning (om det behövs)
   */
  calculateTotalPrice(pricePerUnit: number, hours: number, quantity: number = 1): number {
    return pricePerUnit * hours * quantity;
  }

  /**
   * Hämta status-text på svenska
   */
  getStatusText(status: string): string {
    const statusMap: Record<string, string> = {
      'pending': 'Väntar',
      'confirmed': 'Bekräftad',
      'cancelled': 'Avbokad',
      'picked_up': 'Uthämtad',
      'returned': 'Återlämnad'
    };
    return statusMap[status] || status;
  }

  /**
   * Hämta färg för status
   */
  getStatusColor(status: string): string {
    const colorMap: Record<string, string> = {
      'pending': 'yellow',
      'confirmed': 'green',
      'cancelled': 'red',
      'picked_up': 'blue',
      'returned': 'gray'
    };
    return colorMap[status] || 'gray';
  }

  //Bokningar för "My Bookings" i mina sidor
  getMyBookings(): Observable<{ success: boolean; data: MyBooking[] }> {
    return this.http.get<{ success: boolean; data: MyBooking[] }>(`${environment.apiUrl}/bookings`);
}

}