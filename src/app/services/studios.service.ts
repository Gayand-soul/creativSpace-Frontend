
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';




export interface Studio {
  studio_id: string;
  name: string;
  description: string;
  size_sqm: number;
  price_per_hour_sek: number;
  price_per_hour_eur: number;
  capacity: number;
  is_active: boolean;
  created_at: string;
}

export interface CreateStudioDto {
  name: string;
  description?: string;
  size_sqm?: number;
  price_per_hour_sek: number;
  price_per_hour_eur: number;
  capacity?: number;
}

@Injectable({
  providedIn: 'root'
})

export class StudiosService {
  private apiUrl = environment.apiUrl + '/studios';

  constructor(private http: HttpClient) { }

  // ======================
  // PUBLIKA METODER (alla inloggade)
  // ======================

  /**
   * GET /studios
   * Hämta alla aktiva studios
   */
  getAllStudios(): Observable<Studio[]> {
    return this.http.get<Studio[]>(this.apiUrl).pipe(
      map(studios => studios.map(studio => ({
        ...studio,
        price_per_hour_sek: Number(studio.price_per_hour_sek),
        price_per_hour_eur: Number(studio.price_per_hour_eur)
      })))
    );
  }

  /**
   * GET /studios/:id
   * Hämta en specifik studio
   */
  getStudioById(id: string): Observable<Studio> {
    return this.http.get<Studio>(`${this.apiUrl}/${id}`).pipe(
      map(studio => ({
        ...studio,
        price_per_hour_sek: Number(studio.price_per_hour_sek),
        price_per_hour_eur: Number(studio.price_per_hour_eur)
      }))
    );
  }

  /**
   * GET /studios/:id/availability
   * Hämta lediga tider för en studio
   */
  getAvailability(id: string, date?: string): Observable<any> {
    const url = date 
      ? `${this.apiUrl}/${id}/availability?date=${date}`
      : `${this.apiUrl}/${id}/availability`;
    return this.http.get(url);
  }

  /**
   * GET /studios/:id/bookings
   * Hämta alla bokningar för en specifik studio
   */
  getStudioBookings(id: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/${id}/bookings`);
  }

  /**
   * POST /studios/:id/bookings
   * Boka en studio
   */
  createBooking(studioId: string, start_time: string, end_time: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/${studioId}/bookings`, {
      start_time,
      end_time
    });
  }

  // ======================
  // ADMIN METODER (kräver admin-roll)
  // ======================

  /**
   * POST /studios
   * Skapa en ny studio (admin)
   */
  createStudio(studioData: CreateStudioDto): Observable<Studio> {
    return this.http.post<Studio>(this.apiUrl, studioData);
  }

  /**
   * PUT /studios/:id
   * Uppdatera en studio (admin)
   */
  updateStudio(id: string, studioData: Partial<CreateStudioDto>): Observable<Studio> {
    return this.http.put<Studio>(`${this.apiUrl}/${id}`, studioData);
  }

  /**
   * DELETE /studios/:id
   * Ta bort en studio (admin)
   */
  deleteStudio(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }
}