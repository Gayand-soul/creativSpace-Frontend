import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';  

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  email: string = '';
  password: string = '';
  rememberMe: boolean = false;
  loading: boolean = false;
  errorMessage: string = '';

  constructor(private auth: AuthService) {}

  onSubmit() {
    this.loading = true;
    this.errorMessage = '';
    
    this.auth.login(this.email, this.password).subscribe({
      next: () => {
        // Navigering hanteras redan i AuthService
        console.log('✅ Inloggning lyckades');
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || 'Inloggning misslyckades';
        console.error('❌ Inloggning misslyckades:', err);
      }
    });
  }

  forgotPassword() {
    console.log('Forgot password clicked');
  }

  signInWithGoogle() {
    console.log('Google sign in clicked');
  }

  signInWithFacebook() {
    console.log('Facebook sign in clicked');
  }

  getBackgroundImage(): string {
    return '/assets/images/backgroundimage/Spotlight100.jpg';
  }
}