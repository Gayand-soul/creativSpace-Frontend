
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';


@Injectable({
  providedIn: 'root'
})
export class TestErrorService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  testServerError() {
    return this.http.get(`${this.apiUrl}/api/test-error`);
  }

  testUnauthorized() {
    return this.http.get(`${this.apiUrl}/api/test-unauthorized`);
  }

  testValidationError() {
    return this.http.post(`${this.apiUrl}/api/test-validation`, {});
  }
}