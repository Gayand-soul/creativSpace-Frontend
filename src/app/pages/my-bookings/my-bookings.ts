import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { BookingService, MyBooking } from '../../services/booking.service';
import { environment } from '../../../environments/environment';
import { RouterLink } from '@angular/router';
import { ChangeDetectorRef } from '@angular/core';



@Component({
  selector: 'app-my-bookings',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink],
  templateUrl: './my-bookings.html',
  styleUrl: './my-bookings.css',
})

export class MyBookings implements OnInit {

  private bookingService = inject(BookingService);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);


  bookings: MyBooking[] = [];
  loading = false;
  showInvoiceModal = false;
  selectedBooking: MyBooking | null = null;
  selectedBookings = new Set<string>();        // track selected booking IDs
  cancelLoading = false;                       // optional loading indicator


  ngOnInit(): void {
    this.loadBookings();
  }

  loadBookings() {
    this.loading = true;
    this.bookingService.getMyBookings().subscribe({
      next: (res) => {
        console.log('Received bookings:', res);
        this.bookings = res.data.map(booking => ({  // 🔵 NEW
          ...booking,
          createdAt: booking.createdAt ?? booking.created_at ?? undefined  // 🔵 NEW: ?? instead of || avoids TypeScript strict null error
        }));
        this.loading = false;
        this.cdr.markForCheck(); // Force view update
        
      },
      error: (err) => {
        console.error('Error fetching bookings:', err);
        this.loading = false;
         this.cdr.markForCheck();
      }
    });
  }

  toggleSelection(bookingId: string) {
    if (this.selectedBookings.has(bookingId)) {
      this.selectedBookings.delete(bookingId);
    } else {
      this.selectedBookings.add(bookingId);
    }
  }

  isSelected(bookingId: string): boolean {
    return this.selectedBookings.has(bookingId);
  }

  cancelSelected() {
    if (this.selectedBookings.size === 0) return;
    if (!confirm(`Cancel ${this.selectedBookings.size} selected booking(s)?`)) return;
    this.cancelLoading = true;
    const promises = Array.from(this.selectedBookings).map(bookingId =>
      this.http.patch(`${environment.apiUrl}/bookings/${bookingId}/status`, { status: 'cancelled' }).toPromise()
    );
    Promise.all(promises)
      .then(() => {
        this.loadBookings();           // refresh list
        this.selectedBookings.clear();
        this.cancelLoading = false;
      })
      .catch(err => {
        console.error('Error cancelling bookings:', err);
        alert('Failed to cancel some bookings. Check console.');
        this.cancelLoading = false;
      });
  }


  // Check if booking can be cancelled (pending/confirmed and start date > today)
  canCancel(booking: MyBooking): boolean {
    const today = new Date();
    const start = new Date(booking.startDate);
    return (booking.status === 'pending' || booking.status === 'confirmed') && start > today;
  }

   cancelBooking(bookingId: string) {
    if (!confirm('Are you sure you want to cancel this booking?')) return;
    this.http.patch(`${environment.apiUrl}/bookings/${bookingId}/status`, { status: 'cancelled' })
      .subscribe({
        next: () => {
          // Refresh list
          this.loadBookings();
        },
        error: (err) => console.error('Cancel failed:', err)
      });
  }

  // Compute subtotal, VAT, total from items (or use totalPrice if items not available)
  getTotals(booking: MyBooking): { subtotal: number; vat: number; total: number } {
    console.log('getTotals called for booking:', booking);
    console.log('Items:', booking.items);
    if (booking.items && booking.items.length) {
      console.log('Item details:', JSON.stringify(booking.items, null, 2));
      const subtotal = booking.items.reduce((sum, item) => {
        console.log(`Item ${item.name}: pricePerDay=${item.pricePerDay}, quantity=${item.quantity}`);
        return sum + (item.pricePerDay || 0) * item.quantity;
      }, 0);
      const vat = subtotal * 0.25;
      const total = subtotal + vat;
      console.log(`Calculated subtotal: ${subtotal}, vat: ${vat}, total: ${total}`);
      return { subtotal, vat, total };
      } else {
        // Fallback
        const total = booking.totalPrice;
        const subtotal = total / 1.25;
        const vat = total - subtotal;
        return { subtotal, vat, total };
      }
  }

  //Helper to display the performed /booking date
  getPerformedDate(booking: MyBooking): Date | null {
    const raw = booking.createdAt || booking.created_at; // 🔵 NEW: check both field names
    return raw ? new Date(raw) : null;                   // 🔵 NEW: return null if not available so template shows nothing
  }

  get allSelected(): boolean {
    const cancelable = this.bookings.filter(b => this.canCancel(b));
    return cancelable.length > 0 && cancelable.every(b => this.selectedBookings.has(b.bookingId));
  }

  toggleSelectAll(event: any) {
    if (event.target.checked) {
      // Select all cancelable bookings
      this.bookings.forEach(b => {
        if (this.canCancel(b)) {
          this.selectedBookings.add(b.bookingId);
        }
      });
    } else {
      this.selectedBookings.clear();
    }
  }

  openInvoice(booking: MyBooking) {
    this.selectedBooking = booking;
    this.showInvoiceModal = true;
  }

  closeModal() {
    this.showInvoiceModal = false;
    this.selectedBooking = null;
  }

}
