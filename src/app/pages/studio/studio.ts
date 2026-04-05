import { Component, AfterViewInit, ElementRef, ViewChildren, QueryList, ChangeDetectorRef, OnInit, inject} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { StudiosService } from '../../services/studios.service';
import { CartIconComponent } from '../../components/cart-icon/cart-icon';
import { CartService } from '../../services/cart.service';
import { NotificationService } from '../../services/notification.service';




// Registrera ScrollTrigger plugin
gsap.registerPlugin(ScrollTrigger);

interface StudioCard {
  id: number;
  studioUuid?: string;      // ← new property for the actual UUID from backend
  title: string;
  description: string;
  image: string;
  pricePerDay?: number;
  showCalendar?: boolean;
  sections?: {
    heading: string;
    items: string[];
  }[];
}

// Calendar-related interfaces
interface CalendarDay {
  dayNumber: number;
  date: Date;
  isCurrentMonth: boolean;
  status: 'available' | 'selected' | 'booked' | 'disabled';
}

// Interface för backend-data (anpassa efter din backend)
interface BackendStudio {
  studio_id: string;
  name: string;
  description: string;
  price_per_hour_sek: number;
  capacity?: number;
  is_active: boolean;
  // ... andra fält
}

@Component({
  selector: 'app-studio',
  standalone: true,
  imports: [CommonModule, CartIconComponent],
  templateUrl: './studio.html',
  styleUrl: './studio.css'
})

export class Studio implements AfterViewInit, OnInit {

   // Holds the currently selected studio for the modal
  selectedItem: any = null;

  // Holds the selected date strings for that studio
  selectedDates: string[] = [];  

  private cartService = inject(CartService);
  private notifService = inject(NotificationService);

  @ViewChildren('cardElement') cardElements!: QueryList<ElementRef>;

  // Animationsdel: Ord och punkter som läggs till i h1-rubriken
  lifeWord = '';
  dots = '';

  // Data från backend
  backendStudios: BackendStudio[] = [];
  
  // Studio cards data (kombinerar statisk data med backend-data)
  cards: StudioCard[] = [
    // Dessa fylls på med dynamisk data från backend i ngOnInit
  ];

  // Filter state från queryParams
  activeFilters: any = {};

  // Injicera ChangeDetectorRef
  constructor(
    private cdr: ChangeDetectorRef,
    private studiosService: StudiosService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  // CALENDAR STATE
  // Kalender-relaterade properties
  weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  currentMonth: { [key: number]: Date } = {};
  selectedDatesMap: { [key: number]: Set<string> } = {};
  bookedDatesMap: { [key: number]: string[] } = {};
  calendarDaysMap: { [key: number]: CalendarDay[] } = {};

  // INITIALISERING
  ngOnInit() {
    // Lyssna på queryParams för filter
    this.route.queryParams.subscribe(params => {
      this.activeFilters = params;
      console.log("Studio - queryParams mottagna:", params);
      
      // Ladda studios från backend
      this.loadStudios();
    });
  }

  // Ladda studios från backend
  private loadStudios(): void {
    this.studiosService.getAllStudios().subscribe({
      next: (data: any[]) => {  // Använd any[] eller skapa ett interface
        this.backendStudios = data;
        console.log("Studios från backend:", data);
        
        // Kombinera statisk data med backend-data
        this.buildCardsFromBackend();
        
        // Initiera kalendrar
        setTimeout(() => {
          this.initializeCalendars();
        }, 100);
      },
      error: (err) => {
        console.error("Kunde inte ladda studios:", err);
        // Fallback till statisk data om backend misslyckas
        this.buildStaticCards();
        setTimeout(() => {
          this.initializeCalendars();
        }, 100);
      }
    });
  }

  // Bygg kort från backend-data
 private buildCardsFromBackend(): void {
  // Static card data (as you had originally)
  const staticCards: StudioCard[] = [
    {
      id: 1,
      title: 'Photo Studio A-Photography Sessions',
      description: 'The studio, designed for versatile photo sessions, is presented as a complete, ready-to-use space. All items visible in the image are included in the offering, providing essential equipment for professional photography work.',
      image: 'assets/images/thumbnails/PhotoStudioA100.jpg',
      pricePerDay: 1500,
      showCalendar: false,
      sections: [
        {
          heading: 'Camera',
          items: [
            'DSLR or mirrorless camera (Canon, Sony)',
            'Portrait lens (85mm)',
            'Wide-angle lens (16-35mm)',
            'Memory cards high speed',
            'Cables, backgrounds, mirrors'
          ]
        },
        {
          heading: 'Lighting',
          items: [
            'Studio flash heads (400-1000W)',
            'Softboxes',
            'Umbrellas',
            'Reflectors',
            'Light stands & boom arms'
          ]
        }
      ]
    },
    {
      id: 2,
      title: 'Film & Commercial Studio Room',
      description: 'Book this video production studio on a flexible basis: as an empty space or with a full equipment package. Our extensive rental offerings include professional cinema cameras, lenses, lighting and sound packages, a variety of backgrounds and settings for different looks, monitoring solutions, and all essential production gear.',
      image: 'assets/images/thumbnails/FilmStudio10.jpg',
      pricePerDay: 1800,
      showCalendar: false,
      sections: [
        {
          heading: 'Cameras & Movement',
          items: [
            'Cinema/video cameras (Blackmagic, SonyFX, Canon C-series)',
            'Cine/video lenses',
            'Tripod with fluid head',
            'Gimbal/stabilizer',
            'Slider or dolly system'
          ]
        },
        {
          heading: 'Lighting',
          items: [
            'LED panels (bi-color & RGB)',
            'Key, fill, back lights',
            'Soft lights & hard lights'
          ]
        },
        {
          heading: 'Audio & Monitoring',
          items: [
            'Field recorder (Zoom, Tascam, Sound Devices)',
            'Lavalier mics & Shotgun microphone',
            'Director`s monitor & External field monitor',
            'HDMI/SDI cables & Modular set walls'
          ]
        }
      ]
    },
    {
      id: 3,
      title: 'Music Studio – Recording & Editing',
      description: 'Equipped with a dedicated, sound-isolated vocal booth to capture pristine and clear vocal tracks. This comprehensive package comes with industry-standard software, full acoustic treatment, a professional audio interface, and all necessary recording gear. See below for a detailed list of included items.',
      image: 'assets/images/thumbnails/musikProducer100.jpg',
      pricePerDay: 1900,
      showCalendar: false,
      sections: [
        {
          heading: 'Recording Equipment',
          items: [
            'Condenser microphone (vocals)',
            'Dynamic microphones (instruments)',
            'Pop filter, Shock mount'
          ]
        },
        {
          heading: 'Audio Interface & Acoustic Treatment',
          items: [
            'Audio Interface (2-8 inputs)',
            'Preamps (if external)',
            'Acoustic panels, Bass traps',
            'Diffusers & Vocal booth or isolation panels (optional)'
          ]
        },
        {
          heading: 'Computer & Software',
          items: [
            'DAW software (Ableton Live, Logic Pro, Pro Tools)',
            'Audio plugins & virtual instruments',
            'External hard drives/SSDs'
          ]
        }
      ]
    },
    {
      id: 4,
      title: 'Video Editing Room - Post Production Hub',
      description: 'Step into a space engineered for focus and creative flow. This professional-grade editing room provides the perfect environment and cutting-edge technology to maximize your efficiency and elevate your final product. See below for the tools that will supercharge your workflow.',
      image: 'assets/images/thumbnails/videoEditRum100.jpg',
      pricePerDay: 1100,
      showCalendar: false,
      sections: [
        {
          heading: 'Workstation',
          items: [
            'High-performance computer (min 32GB RAM, fast SSD storage, Backup system)',
            'Dual monitors & Color-calibrated display',
            'Software for Video editing (Adobe Premiere Pro, DaVinci Resolve, Final Cut Pro)'
          ]
        },
        {
          heading: 'Audio & Workspace',
          items: [
            'Studio monitors or high-quality headphones',
            'Audio interface (optional)',
            'Ergonomic desk, Adjustable chair',
            'Keyboard, mouse, control surfaces'
          ]
        }
      ]
    }
  ];

    // Mapping from static card id to actual UUID from database
  const uuidMap: { [key: number]: string } = {
    1: '211fb87c-aec4-4189-9250-1d43e4ac16d8',   // Photo Studio A - Photography Sessions
    2: 'd4cc70a9-3f9a-4ac7-bbd5-81910f51df46',   // Film & Commercial Studio Room
    3: '0a8e379a-fc42-4c90-87ea-b8d404e5b789',   // Music Studio – Recording & Editing
    4: 'dc542bb8-dac4-4b7d-b105-a046c23a7466'    // Video Editing Room - Post Production Hub
  };

  this.cards = staticCards.map(card => {
    const uuid = uuidMap[card.id];
    
    // Optional: find backend studio by UUID to get real price (if available)
    const backendMatch = this.backendStudios.find(bs => bs.studio_id === uuid);
    return {
      ...card,
      studioUuid: uuid,
      pricePerDay: backendMatch
        ? Number(backendMatch.price_per_hour_sek) * 24
        : card.pricePerDay,
    };
  });

  console.log('Studio cards built from backend:', this.cards);

}

  // Hjälpmetod för att hämta pris från backend baserat på sökterm
  private getPriceFromBackend(searchTerm: string): number | null {
    const studio = this.backendStudios.find(s => 
      s.name && s.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
    return studio ? Number(studio.price_per_hour_sek) : null;
  }

  // Fallback till statisk data (används om backend misslyckas)
  private buildStaticCards(): void {
    this.cards = this.cards; // Behåll den ursprungliga statiska datan
    console.log("Använder statisk studio-data som fallback");
  }

  ngAfterViewInit() {
    // Vänta lite för att DOM ska vara redo
    setTimeout(() => {
      this.setupAnimations();
    }, 100);
  }

  // Kalender-initialisering: Sätt upp kalenderdata för varje card
  private initializeCalendars() {
    this.cards.forEach(card => {
      this.currentMonth[card.id] = new Date();
      this.selectedDatesMap[card.id] = new Set();
      this.bookedDatesMap[card.id] = this.getBookedDatesForProduct(card.id);
      this.updateCalendar(card.id);
    });
  }

  // ANIMATIONS
  private setupAnimations() {
    console.log('setupAnimations körs');
    
    // Animera rubriken - först in, sedan färg och storlek, sedan "life", sedan punkter
    const timeline = gsap.timeline();
    
    timeline.from('.main-title', {
      y: -100,
      opacity: 0,
      duration: 0.8,
      ease: 'power3.out',
      onComplete: () => console.log('Rubrik har glidit in')
    })
    .to('.main-title', {
      scale: 1.1,
      duration: 0.6,
      ease: 'power2.inOut',
      onComplete: () => console.log('Rubrik har blivit större')
    }, '+=0.2')
    .to('.main-title', {
      keyframes: [
        { color: '#5aec06', duration: 0.25 },
        { color: '#10e98e', duration: 0.35 },
        { color: '#189e06', duration: 0.45 },
        { color: '#d6ec0a', duration: 0.55 },
        { color: '#f5f108', duration: 0.75 },
        { color: '#003d82', duration: 0.3 }
      ],
      ease: 'none',
      onComplete: () => console.log('Rubrik har genomgått färgövergång till mörkblå')
    })
    .call(() => {
      console.log('Startar "life" animation');
      this.typeLifeWord();
    });

    // Animera varje card när den kommer in i viewport
    this.cardElements.forEach((cardRef, index) => {
      const card = cardRef.nativeElement;
      
      gsap.from(card, {
        scrollTrigger: {
          trigger: card,
          start: 'top 80%',
          end: 'top 20%',
          toggleActions: 'play none none reverse',
        },
        y: 100,
        opacity: 0,
        scale: 0.9,
        duration: 0.8,
        ease: 'power3.out'
      });
    });
  }

  // Animera "Life" bokstav för bokstav
  private typeLifeWord() {
    const word = 'Life';
    let index = 0;
    
    const interval = setInterval(() => {
      if (index < word.length) {
        this.lifeWord += word[index];
        index++;
        this.cdr.detectChanges();
        console.log('Bokstav tillagd, lifeWord är nu:', this.lifeWord);
      } else {
        clearInterval(interval);
        console.log('Ordet "life" färdigt! Startar punkter...');
        setTimeout(() => {
          this.addDotsOneByOne();
        }, 300);
      }
    }, 100);
  }

  // Animation: Lägg till punkter en i taget
  private addDotsOneByOne() {
    console.log('addDotsOneByOne körs!');
    let count = 0;
    const interval = setInterval(() => {
      if (count < 7) {
        this.dots += '.';
        count++;
        console.log('Punkt tillagd, dots är nu:', this.dots);
        this.cdr.detectChanges();
      } else {
        clearInterval(interval);
        console.log('Alla 7 punkter tillagda!');
      }
    }, 200);
  }

  // Simulera bokade datum från databas/backend
  private getBookedDatesForProduct(productId: number): string[] {
    const bookedDates: { [key: number]: string[] } = {
      1: ['2025-04-20', '2025-04-21', '2025-04-22', '2025-05-05', '2025-05-06'],
      2: ['2025-05-18', '2025-06-19', '2025-07-10', '2025-08-11', '2025-08-12']
    };
    return bookedDates[productId] || [];
  }

  // CALENDAR LOGIC
  getMonthYear(itemId: number): string {
    const date = this.currentMonth[itemId] ?? new Date();
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  previousMonth(itemId: number): void {
    const current = this.currentMonth[itemId];
    this.currentMonth[itemId] = new Date(current.getFullYear(), current.getMonth() - 1, 1);
    this.updateCalendar(itemId);
  }

  nextMonth(itemId: number): void {
    const current = this.currentMonth[itemId];
    this.currentMonth[itemId] = new Date(current.getFullYear(), current.getMonth() + 1, 1);
    this.updateCalendar(itemId);
  }

  updateCalendar(itemId: number): void {
    this.calendarDaysMap[itemId] = this.getCalendarDays(itemId);
  }

  getCalendarDays(itemId: number): CalendarDay[] {
    const current = this.currentMonth[itemId];
    const year = current.getFullYear();
    const month = current.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    let startDay = firstDay.getDay() - 1;
    if (startDay === -1) startDay = 6;
    
    const days: CalendarDay[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    for (let i = 0; i < startDay; i++) {
      days.push({
        dayNumber: 0,
        date: new Date(year, month, 1),
        isCurrentMonth: false,
        status: 'disabled'
      });
    }
    
    for (let day = 1; day <= lastDay.getDate(); day++) {
      const date = new Date(year, month, day);
      date.setHours(0, 0, 0, 0);
      const dateString = this.formatDate(date);
      
      let status: 'available' | 'selected' | 'booked' | 'disabled' = 'available';
      
      if (date < today) {
        status = 'disabled';
      } else if (this.bookedDatesMap[itemId]?.includes(dateString)) {
        status = 'booked';
      } else if (this.selectedDatesMap[itemId]?.has(dateString)) {
        status = 'selected';
      }
      
      days.push({
        dayNumber: day,
        date: date,
        isCurrentMonth: true,
        status: status
      });
    }

    while (days.length % 7 !== 0 || days.length < 42) {
      days.push({
        dayNumber: 0,
        date: new Date(),
        isCurrentMonth: false,
        status: 'disabled'
      });
    }
    
    return days;
  }

  toggleDate(id: number, day: CalendarDay) {
    if (!day.isCurrentMonth || day.status === 'booked' || day.status === 'disabled')
      return;

    const key = this.formatDate(day.date);

    if (this.selectedDatesMap[id].has(key)) {
      this.selectedDatesMap[id].delete(key);
      day.status = 'available';
    } else {
      this.selectedDatesMap[id].add(key);
      day.status = 'selected';
    }

    this.calendarDaysMap[id] = this.calendarDaysMap[id].slice();
  }

  formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  getSelectedDates(id: number): string[] {
    return Array.from(this.selectedDatesMap[id] || []).sort();
  }

  getTotalPrice(id: number): number {
    const card = this.cards.find(c => c.id === id);
    if (!card) return 0;
    return (card.pricePerDay || 0) * this.getSelectedDates(id).length;
  }

  // MODALA  VYN för att visa bokningsinfo-----------MODALA VYN
  activeInfoCard: number | null = null;

  openInfo(id: number) {

    // get the studio data
    this.selectedItem = this.cards.find(c => c.id === id);
     // get the selected dates
     this.selectedDates = this.getSelectedDates(id); 

    this.activeInfoCard = id;
    document.body.style.overflow = 'hidden';

  }

  closeInfoModal() {
    this.activeInfoCard = null;
    document.body.style.overflow = '';
  }

  openBookingDetails(card: StudioCard) {
    const dates = this.getSelectedDates(card.id);

    console.log("Booking info:", {
      studio: card.title,
      dates: dates,
      total: this.getTotalPrice(card.id)
    });
    
   
  }

  // Lägg i varukorg = StudioCard=Add to Cart
 addToCart(item: any): void {


  // Ensure we have selected dates
  if (!this.selectedDates || this.selectedDates.length === 0) {
    this.notifService.warning('Please select at least one day before adding to cart.', 2000);
    return;
  }

  // Get the first and last selected dates
  const selectedDays = this.selectedDates.length;
  const startDate = new Date(this.selectedDates[0]);
  
  // For a single day, we need endDate = startDate + 1 day (to satisfy database constraint)
  let endDate: Date;
  if (selectedDays === 1) {
    endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 1);
  } else {
    endDate = new Date(this.selectedDates[selectedDays - 1]);
  }

  // Build the cart item using the studio data
  const cartItem = {
    equipmentId: Number(item.id),            // optional numeric ID (if needed)
    equipmentUuid:  item.studioUuid || String(item.id), // real UUID from backend
    equipmentName: item.title,
    pricePerDay: item.pricePerDay,           // studio daily price (make sure this exists)
    selectedDays: selectedDays,
    startDate: startDate,
    endDate: endDate,
    type: 'studio' as const  // use 'as const' to make it literal type
  };

  // Add to cart
  this.cartService.addToCart(cartItem);
  console.log('Added to cart:', cartItem);

  // Optional: show success message and close modal
  this.closeInfoModal();  // close the modal after adding
}

  
}







