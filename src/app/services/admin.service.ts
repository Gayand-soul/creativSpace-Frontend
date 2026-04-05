
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import  { environment } from '../../environments/environment';


export interface AdminStats {
  totalRevenue: number;
  totalBookings: number;
  pendingOrders: number;
  cancelledOrders: number;
}

@Injectable({ providedIn: 'root' })

export class AdminService {

     private apiUrl = environment.apiUrl + '/admin';

     constructor(private http: HttpClient) {}

     //hämta statistiken till tabell ="Recent booking list". 
    getStats(): Observable<AdminStats> {
      return this.http.get<AdminStats>(`${this.apiUrl}/stats`);
  }

   getRecentBookings(range: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/recent-bookings?range=${range}`);
  }

  //hämta statistik till Adminsida="Recent booking list".
  getBookingStatusStats(range: string = 'today'): Observable<any> {
    return this.http.get(`${this.apiUrl}/booking-status-stats?range=${range}`);
  }

  //hämta till Adminsida="Recent booking list" table
  getRevenueByCategory(): Observable<{ category: string; total: number }[]> {
    return this.http.get<{ category: string; total: number }[]>(`${this.apiUrl}/revenue-by-category`);
  }

  //hämta info till tabell = Equipment/Studio changes table; alla 3 metoder till samma tabell
  getAllBookings(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/bookings/all`);
  }
  updateBooking(id: string, data: { start_date: string; end_date: string }): Observable<any> {
    console.log('📤 updateBooking called with id:', id, 'data:', data);
    return this.http.put(`${this.apiUrl}/bookings/${id}`, data, {
    headers: { 'Content-Type': 'application/json' }
    });
  }
  deleteBooking(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/bookings/${id}`);
  }

}

