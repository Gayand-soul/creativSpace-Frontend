
// src/app/services/equipment.service.ts

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Equipment, CreateEquipmentDto, UpdateEquipmentDto } from '../models/equipment.model';
import { environment } from '../../environments/environment';




@Injectable({
  providedIn: 'root'
})

export class EquipmentService {
  private apiUrl = environment.apiUrl + '/equipment'; 

  constructor(private http: HttpClient) { 
     // 🔥🔥🔥 DEBUG - VISA MILJÖINFORMATION 🔥🔥🔥
    console.log('🔧 BookingService - Environment:', environment.production ? '🚀 PRODUCTION' : '💻 DEVELOPMENT');
    console.log('📡 BookingService - API URL:', this.apiUrl);
    console.log('📡 BookingService - Full URL:', this.apiUrl + '/bookings');
  }

  // ======================
  // 📍 PUBLIKA METODER (alla inloggade)
  // ======================

  /**
   * GET /equipment
   * Hämta ALL utrustning
   */
  getAllEquipment(): Observable<Equipment[]> {
    return this.http.get<Equipment[]>(this.apiUrl).pipe(
      map(equipment => equipment.map(item => ({
        ...item,
        price_per_day: Number(item.price_per_day)
      })))
    );
  }

  /**
   * GET /equipment?category=...
   * Hämta utrustning filtrerat på kategori
   */
  getEquipmentByCategory(category: string): Observable<Equipment[]> {
    return this.http.get<Equipment[]>(`${this.apiUrl}?category=${category}`).pipe(
      map(equipment => equipment.map(item => ({
        ...item,
        price_per_day: Number(item.price_per_day)
      })))
    );
  }

  /**
   * GET /equipment/:id
   * Hämta en specifik utrustning
   */
  getEquipmentById(id: string): Observable<Equipment> {
    return this.http.get<Equipment>(`${this.apiUrl}/${id}`).pipe(
      map(item => ({
        ...item,
        price_per_day: Number(item.price_per_day)
      }))
    );
  }

  /**
   * GET /equipment/:id/bookings
   * Hämta bokningar för en specifik utrustning
   */
  getEquipmentBookings(id: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/${id}/bookings`);
  }

  /**
   * POST /equipment/:id/bookings
   * Boka utrustning
   */
  createBooking(
    equipmentId: string, 
    start_time: string, 
    end_time: string, 
    quantity: number = 1
  ): Observable<any> {
    return this.http.post(`${this.apiUrl}/${equipmentId}/bookings`, {
      start_time,
      end_time,
      quantity
    });
  }

  // ======================
  // 📍 ADMIN METODER (kräver admin-roll)
  // ======================

  /**
   * POST /equipment
   * Skapa ny utrustning (admin)
   */
  createEquipment(data: CreateEquipmentDto): Observable<Equipment> {
    return this.http.post<Equipment>(this.apiUrl, data);
  }

  /**
   * POST /equipment (bulk)
   * Skapa flera utrustningar samtidigt (admin)
   */
  createMultipleEquipment(items: CreateEquipmentDto[]): Observable<Equipment[]> {
    return this.http.post<Equipment[]>(this.apiUrl, items);
  }

  /**
   * PUT /equipment/:id
   * Uppdatera utrustning (admin)
   */
  updateEquipment(id: string, data: UpdateEquipmentDto): Observable<Equipment> {
    return this.http.put<Equipment>(`${this.apiUrl}/${id}`, data);
  }

  /**
   * DELETE /equipment/:id
   * Ta bort utrustning (admin)
   */
  deleteEquipment(id: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }
}