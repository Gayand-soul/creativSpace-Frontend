import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './signup.html',
  styleUrl: './signup.css',
})

export class Signup {
  // Form fields
  fullname: string = '';
  email: string = '';
  password: string = '';
  confirmPassword: string = '';
  acceptTerms: boolean = false;
  
  loading: boolean = false;
  errorMessage: string = '';

  constructor(private auth: AuthService) {}

  onSubmit() {
    // Validering
    if (!this.fullname || !this.email || !this.password || !this.confirmPassword) {
      alert('All fields must be filled in');
      return;
    }

    if (!this.passwordsMatch()) {
      alert('Passwords do not match!');
      return;
    }
    
    if (!this.acceptTerms) {
      alert('You must accept the terms');
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    // 🔥 Anropa AuthService.register
    this.auth.register({
      email: this.email,
      password: this.password,
      name: this.fullname,
      phone: '',  // Kan läggas till i formuläret om du vill
      role: 'customer'  // Default roll
    }).subscribe({
      next: () => {
        console.log(' Registration successful');
        // Navigering hanteras redan i AuthService
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || 'Registrering misslyckades';
        console.error('Registration failed:', err);
      }
    });
  }

  // Kontrollera om lösenorden matchar
  passwordsMatch(): boolean {
    return this.password === this.confirmPassword;
  }

  signInWithGoogle() {
    console.log('Google sign in clicked');
  }

  signInWithFacebook() {
    console.log('Facebook sign in clicked');
  }

  getBackgroundImage(): string {
    return '/assets/images/backgroundimage/Sign10.jpg';
  }
}