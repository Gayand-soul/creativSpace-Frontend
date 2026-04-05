import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestErrorService } from '../../services/test-error.service';
import { environment } from '../../../environments/environment';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-test-error.component.ts',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './test-error.component.ts.html',
  styleUrl: './test-error.component.ts.css',
})

export class TestErrorComponentTs {

  apiUrl = environment.apiUrl;

  constructor(private testService: TestErrorService,
    private http: HttpClient){}

  testServerError() {
    this.http.get(`${this.apiUrl}/api/test-error`).subscribe({
      next: (data) => console.log('Success:', data),
      error: (err) => console.log('Error handled by interceptor:', err)
    });
  }

 testUnauthorized() {
    this.http.get(`${this.apiUrl}/api/test-unauthorized`).subscribe({
      next: (data) => console.log('Success:', data),
      error: (err) => console.log('Error handled by interceptor:', err)
    });
  }

   testValidationError() {
    this.http.post(`${this.apiUrl}/api/test-validation`, {}).subscribe({
      next: (data) => console.log('Success:', data),
      error: (err) => console.log('Error handled by interceptor:', err)
    });
  }

  testNetworkError() {
    // Testa en URL som inte finns
    this.http.get('http://localhost:9999/api/test').subscribe({
      next: (data) => console.log('Success:', data),
      error: (err) => console.log('Error handled by interceptor:', err)
    });
  }

}
