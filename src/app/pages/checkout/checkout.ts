import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { NotificationService } from '../../services/notification.service';
import { environment } from '../../../environments/environment';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-checkout',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
})
export class Checkout {
  private cartService = inject(CartService);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private notifService = inject(NotificationService);

  // Cart data
  protected cart = this.cartService.cart;

  // UI state signals
  protected paymentMethod = signal<'card' | 'swish' | 'invoice'>('card');
  protected termsAccepted = signal<boolean>(false);
  protected isSubmitting = signal<boolean>(false);
  protected orderComplete = signal<boolean>(false);
  protected currentStep = signal<number>(1); // 1 = Order Overview, 2 = Customer Info, 3 = Payment, 4 = Confirmation

  // Reactive Form
  protected checkoutForm: FormGroup;

  constructor() {
    this.checkoutForm = this.fb.group({
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', Validators.required],
      address: ['', Validators.required],
      city: ['', Validators.required],
      zipCode: ['', Validators.required],
      message: ['']
    });
  }

  ngOnInit(): void {
    if (this.cart().items.length === 0) {
      this.router.navigate(['/gear']);
    }
  }

  protected get totalAmount(): number {
    return this.cart().total;
  }

  protected selectPaymentMethod(method: 'card' | 'swish' | 'invoice'): void {
    this.paymentMethod.set(method);
  }

  protected toggleTerms(): void {
    this.termsAccepted.update(value => !value);
    if (this.termsAccepted()) {
      this.advanceStep(3);
    }
  }

  protected isFormValid(): boolean {
    return this.checkoutForm.valid && this.termsAccepted();
  }

  protected advanceStep(step: number): void {
    if (step >= this.currentStep()) {
      this.currentStep.set(step);
    }
  }

  // Main order method
  protected placeOrder(): void {
    if (!this.isFormValid()) return;
    this.advanceStep(4); // Step 4: Confirmation
    this.isSubmitting.set(true);

    const formVal = this.checkoutForm.value;
    const items = this.cart().items;
    const firstItem = items[0];
    const bookingType = firstItem.type;

    let createUrl: string;
    if (bookingType === 'equipment') {
      createUrl = `${environment.apiUrl}/equipment/${firstItem.equipmentUuid}/bookings`;
    } else {
      createUrl = `${environment.apiUrl}/studios/${firstItem.equipmentUuid}/bookings`;
    }

    this.http.post(createUrl, {
      start_time: this.getEarliestStartDate(),
      end_time: this.getLatestEndDate(),
      quantity: bookingType === 'equipment' ? 1 : undefined
    }).subscribe({
      next: (createRes: any) => {
        const bookingId = createRes.bookingId;
        this.http.post(`${environment.apiUrl}/bookings/confirm`, {
          bookingId: bookingId,
          bookingType: bookingType
        }).subscribe({
          next: (confirmRes: any) => {
              this.notifService.success(
              `[CHECKOUT] Booking #${bookingId} confirmed! Check your email.`,
              6000
            );
            this.cartService.clearCart();
            this.orderComplete.set(true);
            this.isSubmitting.set(false);
            this.router.navigate(['/order-confirmation'], {
              state: { bookingId: bookingId, order: createRes }
            });
          },
          error: (err) => {
            console.error('Confirmation failed:', err);
            this.notifService.error('Something went wrong. Please try again or contact us.', 5000);
            this.isSubmitting.set(false);
          }
        });
      },
      error: (err) => {
        console.error('Booking creation failed:', err);
        this.notifService.error('Failed to create booking. Please try again.', 5000);
        this.isSubmitting.set(false);
      }
    });
  }

  // Date helpers
  protected getPickupDate(): string {
    if (this.cart().items.length === 0) return '';
    const earliest = Math.min(...this.cart().items.map(i => new Date(i.startDate).getTime()));
    return new Date(earliest).toLocaleDateString('sv-SE', {
      year: 'numeric', month: 'long', day: 'numeric'
    });
  }

  protected getPickupDates(): string {
    const dates = [...new Set(
      this.cart().items.map(i =>
        new Date(i.startDate).toLocaleDateString('sv-SE', {
          year: 'numeric', month: 'long', day: 'numeric'
        })
      )
    )];
    return dates.join(', ');
  }

  private getEarliestStartDate(): string {
    const earliest = Math.min(...this.cart().items.map(i => new Date(i.startDate).getTime()));
    return new Date(earliest).toISOString();
  }

  private getLatestEndDate(): string {
    const latest = Math.max(...this.cart().items.map(i => new Date(i.endDate ?? i.startDate).getTime()));
    return new Date(latest).toISOString();
  }
}