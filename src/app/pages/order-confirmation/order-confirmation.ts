import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router} from '@angular/router';




@Component({
  selector: 'app-order-confirmation',
  standalone:true,
  imports: [CommonModule],
  templateUrl: './order-confirmation.html',
  styleUrl: './order-confirmation.css',
})

export class OrderConfirmation implements OnInit{

  private router = inject(Router);
  
  // Order data från checkout
  protected orderData: any = null;
  protected orderNumber: string = '';
  protected orderDate: Date = new Date();

  ngOnInit(): void {
    // Hämta orderdata från navigation state
    const navigation = this.router.getCurrentNavigation();
    this.orderData = navigation?.extras?.state?.['order'];

    // Om ingen orderdata finns, navigera tillbaka till startsidan
    if (!this.orderData) {
      this.router.navigate(['/']);
      return;
    }

    // Generera ordernummer (ORD-2024-XXXX)
    this.generateOrderNumber();
  }

  private generateOrderNumber(): void {
    const year = new Date().getFullYear();
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    this.orderNumber = `ORD-${year}-${random}`;
  }

  // Formatera datum för visning
  protected formatDate(date: Date | string): string {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // Beräkna antal dagar mellan två datum
  protected calculateDays(startDate: Date, endDate: Date): number {
    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24));
  }

   // Hämta uthämtningsdatum (tidigaste startdatum)
  protected getPickupDate(): string {
    if (!this.orderData?.items?.length) return '';
    
    const dates = this.orderData.items.map((item: any) => new Date(item.startDate).getTime());
    const earliestDate = new Date(Math.min(...dates));
    
    return earliestDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // Navigera till mina bokningar
  protected goToMyBookings(): void {
    this.router.navigate(['/my-bookings']);
  }

  // Skriv ut bekräftelse
  protected printConfirmation(): void {
    window.print();
  }

}
