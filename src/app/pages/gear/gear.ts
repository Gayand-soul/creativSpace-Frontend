import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router} from '@angular/router';
import { CartIconComponent } from '../../components/cart-icon/cart-icon';




interface GearCard {
  title: string;
  description?: string;
  images?: string[];
  footerText?: string;
  route?: string;
  queryParams?: { [key: string]: string };  // 🔥 Lägg till queryParams i interfacet
}

@Component({
  selector: 'app-gear',
  standalone: true,
  imports: [CommonModule,CartIconComponent],
  templateUrl: './gear.html',
  styleUrl: './gear.css',
})
export class Gear {
  cards: GearCard[] = [
    { 
      title: '360° Cameras',
      description: 'Capture every angle with ease. Our 360° cameras deliver immersive, high-quality footage—perfect for events, travel, real estate, and creative projects.',
      images: [
        'assets/images/GearImages/Cameras/360Cameras.jpg',
      ],
      footerText: 'One camera. Every angle. Create immersive photos and videos effortlessly.',
      route: '/cameras',
      queryParams: { category: '360' }
    },
    { 
      title: 'Cinema Cameras',
      description:'Shoot with cinematic quality using professional-grade video cameras. Perfect for films, commercials, and high-end productions.',
      images: [
        'assets/images/GearImages/Cameras/Capture10.jpg',
      ],
      footerText: 'Unleash your creativity with stunning video quality.',
      route: '/cameras',
      queryParams: { category: 'cinema' }
    },
    { 
      title: 'Lenses',
      description: 'Capture extreme close-ups with stunning detail. From breathtaking close-ups to stunning distant shots, our lenses deliver crystal-clear performance for every creative vision.',
      images: [
        'assets/images/GearImages/Lenses/AllLenses.jpg',
      ],
      footerText: 'Get closer. Capture every detail. See farther.',
      route: '/lenses',
      queryParams: {}  // 🔥 Tomma queryParams fungerar nu
    },
    { 
      title: 'Flashes & Lights', 
      description: 'Shape light your way with reliable lighting solutions designed for studio photography and video.',
      images: [
        'assets/images/GearImages/Lights/StudioLight30.jpg'
      ],
      footerText: 'Shape the light. Perfect the shot.',
      route: '/lights',
      queryParams: {}
    },
    { 
      title: 'DJ & Sound',
      description: 'Power your event with professional DJ equipment—perfect for clubs, parties, and live performances.',
      images: [
        'assets/images/GearImages/Amplify-DJ-Drums/DJset100.jpg'
      ],
      footerText: 'Everything you need to move the crowd.',
      route: '/djsound',
      queryParams: {}
    },
    { 
      title: 'Drones',
      description: 'Equip your drone with all the extras you need to capture more, fly longer, and perform better.',
      images: [
        'assets/images/GearImages/Drones/Drone1Main.jpg'
      ],
      footerText: 'More gear. More flight. More possibilities.',
      route: '/drones',
      queryParams: {}
    },
  ];

  constructor(private router: Router) {}

  navigateToCategory(card: GearCard): void {
    console.log('Clicked card:', card.title, 'Route:', card.route);
    
    if (card.route) {
      // Navigera med queryParams om de finns
      this.router.navigate([card.route], { 
        queryParams: card.queryParams || {} 
      });
    }
  }
}