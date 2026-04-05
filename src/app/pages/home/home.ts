import { Component, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';


@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home.html',
  styleUrl: './home.css',
})

export class Home {
  isHovering = false;
  hoverDirection: 'top' | 'bottom' | 'left' | 'right' | 'up' = 'right'; // LAGT TILL 'up'
  mouseX = 0;
  mouseY = 0;
  prevMouseY = 0; // För att spåra musens riktning
  currentImageSet: 'obj' | 'cam' | 'light' | 'studio' = 'obj';
  
  // För att spåra om musen rör sig uppåt
  isMovingUp = false;
  mouseMoveHistory: number[] = []; // Historik över Y-positioner

  // Alla bildgrupper
  imageSets = {
    obj: [
      'assets/images/thumbnails/obj10.jpg',
      'assets/images/thumbnails/obj20.jpg',
      'assets/images/thumbnails/obj30.jpg',
      'assets/images/thumbnails/obj40.jpg',
    ],
    cam: [
      'assets/images/thumbnails/Cam10.jpg',
      'assets/images/thumbnails/Cam20.jpg',
      'assets/images/thumbnails/Cam30.jpg',
      'assets/images/thumbnails/Cam40.jpg',
    ],
    light: [
      'assets/images/thumbnails/Light10.jpg',
      'assets/images/thumbnails/Light20.jpg',
      'assets/images/thumbnails/Light30.jpg',
      'assets/images/thumbnails/Light40.jpg',
    ],
    studio: [
      'assets/images/thumbnails/Studio60.jpg',
      'assets/images/thumbnails/studio10.jpg',
      'assets/images/thumbnails/Studio30.jpg',
      'assets/images/thumbnails/Studio40.jpg',
      'assets/images/thumbnails/Studio50.jpg'
      
    ]
  };

  // Aktuella bilder som visas
  currentImages: string[] = this.imageSets.obj;

  @HostListener('mousemove', ['$event'])
  onMouseMove(event: MouseEvent) {
    if (!this.isHovering) return;
    
    const mainElement = event.currentTarget as HTMLElement;
    const rect = mainElement.getBoundingClientRect();
    
    // Spara föregående Y-position
    this.prevMouseY = this.mouseY;
    
    // Beräkna musposition
    this.mouseX = event.clientX - rect.left;
    this.mouseY = event.clientY - rect.top;
    
    // Beräkna musens rörelseriktning
    this.calculateMovementDirection();
    
    // Beräkna procentuell position
    const xPercent = (this.mouseX / rect.width) * 100;
    const yPercent = (this.mouseY / rect.height) * 100;
    
    // OM musen rör sig uppåt → visa Cam bilder som följer musen
    if (this.isMovingUp) {
      this.hoverDirection = 'up';
      this.currentImageSet = 'cam';
      this.currentImages = this.imageSets.cam;
    } 
    // ANNARS använd zon-baserad logik
    else if (yPercent < 25) {
      this.hoverDirection = 'top';
      this.currentImageSet = 'light';
      this.currentImages = this.imageSets.light;
    } else if (yPercent > 65) {
      this.hoverDirection = 'bottom';
      this.currentImageSet = 'cam'; // Bottenzonen = Cam
      this.currentImages = this.imageSets.cam;
    } else if (xPercent < 30) {
      this.hoverDirection = 'left';
      this.currentImageSet = 'studio';
      this.currentImages = this.imageSets.studio;
    } else {
      this.hoverDirection = 'right';
      this.currentImageSet = 'obj';
      this.currentImages = this.imageSets.obj;
    }
  }

  calculateMovementDirection() {
    // Lägg till aktuell Y-position till historiken
    this.mouseMoveHistory.push(this.mouseY);
    
    // Behåll bara de senaste 5 positionerna
    if (this.mouseMoveHistory.length > 5) {
      this.mouseMoveHistory.shift();
    }
    
    // Beräkna medelvärdet av de senaste positionerna för jämnare detektering
    if (this.mouseMoveHistory.length >= 3) {
      const recentAvg = this.mouseMoveHistory
        .slice(-3)
        .reduce((a, b) => a + b, 0) / 3;
      
      const olderAvg = this.mouseMoveHistory
        .slice(0, Math.min(3, this.mouseMoveHistory.length - 3))
        .reduce((a, b) => a + b, 0) / Math.min(3, this.mouseMoveHistory.length - 3);
      
      // Bestäm om musen rör sig uppåt (minst 10px skillnad för att undvika falska positiva)
      this.isMovingUp = recentAvg < olderAvg - 10;
    } else {
      this.isMovingUp = false;
    }
  }

  onMouseEnter() {
    this.isHovering = true;
    this.mouseMoveHistory = []; // Rensa historik
  }

  onMouseLeave() {
    this.isHovering = false;
    this.hoverDirection = 'right';
    this.currentImageSet = 'obj';
    this.currentImages = this.imageSets.obj;
    this.isMovingUp = false;
    this.mouseMoveHistory = [];
  }

  getTransform(index: number): string {
    const horizontalGap = 210;
    const startOffset = 100;
    
    switch(this.hoverDirection) {
      case 'top':
        // Light bilder: horisontellt
        return `translateX(${startOffset + (index * horizontalGap)}px) translateY(-${150 + (index * 40)}px)`;
      
      case 'bottom':
        // Cam bilder i bottenzonen: horisontellt
        return `translateX(${startOffset + (index * horizontalGap)}px) translateY(300px)`;
      
      case 'up':
        // Cam bilder som följer musen UPPÅT: "orm"-effekt
        // Varje bild följer med fördröjning
        const followDelay = index * 0.15; // Fördröjning mellan bilderna
        const xOffset = Math.sin(index * 0.5) * 30; // Lite sinus för "orm"-effekt
        const yOffset = index * 60; // Vertikal offset mellan bilderna
        
        // Basposition = musposition med fördröjning och offset
        return `translateX(${this.mouseX + xOffset}px) 
                translateY(${this.mouseY - yOffset - 100}px)`;
      
      case 'left':
        // studio bilder: diagonal från vänster
        return `translateX(-${350 + (index * 80)}px) translateY(${index * 60 - 60}px)`;
      
      case 'right':
      default:
        // Obj bilder: horisontellt
        return `translateX(${startOffset + (index * horizontalGap)}px) translateY(0)`;
    }
  }

  // Metod för att få bild baserat på index
  getImage(index: number): string {
    if (index < this.currentImages.length) {
      return this.currentImages[index];
    }
    return '';
  }

  // Special transition för "up" direction (snabbare för att följa musen)
  getTransition(index: number): string {
    if (this.hoverDirection === 'up') {
      // Mycket snabbare transition för att följa musen
      return 'transform 0.2s cubic-bezier(0.2, 0.8, 0.4, 1) ' + (index * 0.05) + 's, opacity 0.3s ease-out';
    }
    
    return this.isHovering 
      ? 'transform 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) ' + (index * 0.1) + 's, opacity 0.5s ease-out ' + (index * 0.1) + 's' 
      : 'transform 0s ease 0s, opacity 0.3s ease-in 0s';
  }

  // Special opacity för "up" direction
  getOpacity(): string {
    if (this.hoverDirection === 'up') {
      // Visa tydligt när bilderna följer musen
      return '0.9';
    }
    return this.isHovering ? '1' : '0';
  }

  //SKROLL DOWN BUTTON METHOD
  scrollDown() {
  window.scrollTo({
    top: window.innerHeight,
    behavior: 'smooth'
  });
}





}