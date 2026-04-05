
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './contact.html',
  styleUrl: './contact.css'
})

export class Contact {
  contactInfo = {
    email: 'info@creativespace.com',
    telephone: '+46 8 123 456 78',
    openingHours: [
      { day: 'Monday - Friday', time: '09:00 - 18:00' },
      { day: 'Saturday', time: '10:00 - 16:00' },
      { day: 'Sunday', time: 'Closed' }
    ],
    address: {
      street: 'Sunshine Road 1000',
      postal: '0007 Stockholm',
      country: 'Sweden'
    }
  };
}