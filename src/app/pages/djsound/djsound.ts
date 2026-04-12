import { environment } from '../../../environments/environment';
import { Component, OnInit, signal, OnDestroy, inject } from '@angular/core';  // 🔥 LADE TILL OnDestroy
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { EquipmentService } from '../../services/equipment.service';
import { Equipment } from '../../models/equipment.model';
import { SocketService } from '../../services/socket.service';
import { Subscription } from 'rxjs';  // 🔥 För att hantera prenumerationer
import { CartIconComponent } from '../../components/cart-icon/cart-icon';
import { NotificationService } from '../../services/notification.service';
import { firstValueFrom } from 'rxjs';
import { CartService } from '../../services/cart.service';


interface DJSoundProduct {
  id: number;
  equip_id: string;
  title: string;
  description: string;
  artNr: string;
  available: boolean;
  pricePerDay: number;
  mainImage: string;
  thumbnails: string[];
  category: string;
}

interface CalendarDay {
  dayNumber: number;
  date: Date;
  isCurrentMonth: boolean;
  status: 'available' | 'selected' | 'booked' | 'disabled';
}

@Component({
  selector: 'app-djsound',
  standalone: true,
  imports: [CommonModule, CartIconComponent],
  templateUrl: './djsound.html',
  styleUrl: './djsound.css',
})


export class Djsound implements OnInit, OnDestroy {


  // Använd signal för reaktivitet
  isLoading = signal<boolean>(true);
  djsound = signal<DJSoundProduct[]>([]);
  selectedImages: { [key: number]: string } = {};

  // Filter state från queryParams
  activeFilters: any = {};

  // Kalender-relaterade properties
  weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  currentMonth: { [key: number]: Date } = {};
  selectedDatesMap: { [key: number]: Set<string> } = {};
  bookedDatesMap: { [key: number]: string[] } = {};
  calendarDaysMap: { [key: number]: CalendarDay[] } = {};

  
  private socketSubscriptions: Subscription[] = [];  // För att kunna avsluta prenumerationer
  private cartService = inject(CartService);
  

  // Placeholder som data-URL (ingen fil behövs)
  private PLACEHOLDER = 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\' viewBox=\'0 0 200 200\'%3E%3Crect width=\'200\' height=\'200\' fill=\'%23f0f0f0\'/%3E%3Ctext x=\'50\' y=\'115\' font-family=\'Arial\' font-size=\'14\' fill=\'%23999\'%3EI%3C/text%3E%3C/svg%3E';

  constructor(
    public route: ActivatedRoute, 
    private equipmentService: EquipmentService,
    // 🔥🔥🔥 NY INJEKTION 🔥🔥🔥
    private socketService: SocketService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    // 🔥🔥🔥 PRENUMERERA PÅ SOCKET-EVENTS 🔥🔥🔥
    this.setupSocketListeners();

    // Hämta kategori från route data (om den finns)
    const categoryFromData = this.route.snapshot.data['category'];

    // Lyssna på queryParams för alla filter
    this.route.queryParams.subscribe(params => {
      // Spara alla filter
      this.activeFilters = params;

      // Prioritera queryParams, fallback till route data
      const category = params['category'] || categoryFromData;

      console.log("🔍 DJSound - alla queryParams:", params);
      console.log("DJSound - Kategori från URL query:", params['category']);
      console.log("DJSound - Kategori från route data:", categoryFromData);
      console.log("DJSound - Slutlig kategori som används:", category);

      // Ladda DJ & Sound-produkter med filter
      this.loadDJSound(category);
    });
  }

  // 🔥🔥🔥 NY METOD FÖR SOCKET-LYSSNARE 🔥🔥🔥
  private setupSocketListeners(): void {
    console.log("🎧 DJSound - startar socket-lyssnare");

    // Lyssna på nya bokningar
    this.socketSubscriptions.push(
      this.socketService.onBookingCreated().subscribe(data => {
        console.log("🔔 DJSound fick booking-created:", data);
        
        // Kolla om notisen gäller DJ & Sound
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Ny bokning: ${data.message}`);
          this.refreshData(); // Ladda om data för att uppdatera kalendrar
        }
      })
    );

    // Lyssna på uppdaterade bokningar
    this.socketSubscriptions.push(
      this.socketService.onBookingUpdated().subscribe(data => {
        console.log("🔄 DJSound fick booking-updated:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Bokning uppdaterad: ${data.message}`);
          this.refreshData();
        }
      })
    );

    // Lyssna på borttagna bokningar
    this.socketSubscriptions.push(
      this.socketService.onBookingDeleted().subscribe(data => {
        console.log("🗑️ DJSound fick booking-deleted:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Bokning borttagen`);
          this.refreshData();
        }
      })
    );

    // Lyssna på utrustningsuppdateringar (admin)
    this.socketSubscriptions.push(
      this.socketService.onEquipmentUpdate().subscribe(data => {
        console.log("📦 DJSound fick equipment-updated:", data);
        if (data.equipment?.category === 'DJ & Sound') {
          this.showNotification(`Utrustning uppdaterad: ${data.equipment.name}`);
          this.refreshData();
        }
      })
    );
  }

  // 🔥🔥🔥 HJÄLPMETOD FÖR ATT KOLLA OM NOTISEN ÄR RELEVANT 🔥🔥🔥
  private isRelevantBooking(data: any): boolean {
    // Kolla om bokningen gäller DJ & Sound
    // Detta beror på hur ditt data ser ut från backend
    if (data.booking?.category === 'DJ & Sound') return true;
    if (data.booking?.equipment?.category === 'DJ & Sound') return true;
    
    // Kolla om någon av de aktuella produkterna påverkas
    const currentProducts = this.djsound();
    if (data.booking?.equipment_id) {
      return currentProducts.some(p => p.equip_id === data.booking.equipment_id);
    }
    
    return false;
  }

  // 🔥🔥🔥 UPPDATERA DATA EFTER NOTIS 🔥🔥🔥
  private refreshData(): void {
    console.log("🔄 DJSound - laddar om data efter notis");
    // Hämta nuvarande kategori och ladda om
    const currentCategory = this.route.snapshot.queryParams['category'] || 
                            this.route.snapshot.data['category'];
    this.loadDJSound(currentCategory);
  }

  // 🔥🔥🔥 VISA NOTIS I UI 🔥🔥🔥
  private showNotification(message: string): void {
     // Använd NotificationService för att visa notisen
     this.notificationService.info(message, 5000);
  }

  // 🔥🔥🔥 RENSA PRENUMERATIONER VID DESTROY 🔥🔥🔥
  ngOnDestroy(): void {
    console.log("🎧 DJSound - stänger ner socket-prenumerationer");
    this.socketSubscriptions.forEach(sub => sub.unsubscribe());
  }

  // 🔥 Separera datainsamling i egen metod med filterparametrar
  private loadDJSound(category: string): void {

    //börja ladda sidan
    this.isLoading.set(true);

    this.equipmentService.getAllEquipment().subscribe({
      next: (data: Equipment[]) => {
        console.log("📦 RAW DATA FROM BACKEND (DJSound):", data.length, "items");

        // MAPPA backend-data till frontend-modell  
        const mapped = data.map((item, index) => {
          const baseUrl = environment.backendUrl;

          // Hantera pris - använd price_per_day direkt från databasen
          let pricePerDay = 0;
          if (item.price_per_day) {
            pricePerDay = Number(item.price_per_day);
          }

          // Hantera main_image
          let mainImageUrl = this.PLACEHOLDER;

          // Hämta main image från databasens images-tabell via backend
          if (item.main_image) {
            const cleanPath = item.main_image.replace(/^\/+/, '');
            mainImageUrl = `${baseUrl}/${cleanPath}`;
          } 

          // Hantera thumbnails - nu bara en thumbnail (samma som main image)
          let thumbnailsUrls: string[] = [];

          if (mainImageUrl !== this.PLACEHOLDER) {
            // Använd bara main image som thumbnail
            thumbnailsUrls = [mainImageUrl];
          } else {
            // Om ingen main image finns, använd placeholder
            thumbnailsUrls = [this.PLACEHOLDER];
          }

          // Säkerställ att main_image alltid är en giltig URL
          if (mainImageUrl === this.PLACEHOLDER && thumbnailsUrls.length > 0) {
            mainImageUrl = thumbnailsUrls[0];
          }

          return {
            id: index + 1,
            equip_id: item.equip_id,
            title: item.name,
            description: item.description,
            artNr: item.art_nr || `ART-${index + 1}`,
            available: item.quantity > 0,
            pricePerDay: pricePerDay,
            mainImage: mainImageUrl,
            thumbnails: thumbnailsUrls,
            category: item.category
          };
        });

        console.log("📋 MAPPED DATA - alla kategorier:", mapped.map(m => ({ 
          title: m.title, 
          category: m.category,
          price: m.pricePerDay 
        })));

        // Filtrera på kategori om det finns
        let filteredDJSound = mapped;  
        if (category) {
          filteredDJSound = mapped.filter(item => {
            const match = item.category === category;
            console.log(`Jämför: ${item.category} === ${category} = ${match}`);
            return match;
          });
          console.log(`Filtrerade på kategori "${category}": ${filteredDJSound.length} items`);
        }

        // Applicera ytterligare filter från queryParams
        if (this.activeFilters['minPrice']) {
          const minPrice = Number(this.activeFilters['minPrice']);
          filteredDJSound = filteredDJSound.filter(d => d.pricePerDay >= minPrice);
          console.log(`💰 Filtrerat på minPris ${minPrice}: ${filteredDJSound.length} items`);
        }
        
        if (this.activeFilters['maxPrice']) {
          const maxPrice = Number(this.activeFilters['maxPrice']);
          filteredDJSound = filteredDJSound.filter(d => d.pricePerDay <= maxPrice);
          console.log(`💰 Filtrerat på maxPris ${maxPrice}: ${filteredDJSound.length} items`);
        }
        
        if (this.activeFilters['search']) {
          const searchTerm = this.activeFilters['search'].toLowerCase();
          filteredDJSound = filteredDJSound.filter(d => 
            d.title.toLowerCase().includes(searchTerm) || 
            d.description.toLowerCase().includes(searchTerm)
          );
          console.log(`🔍 Filtrerat på sökterm "${searchTerm}": ${filteredDJSound.length} items`);
        }

        if (this.activeFilters['available'] === 'true') {
          filteredDJSound = filteredDJSound.filter(d => d.available);
          console.log(`📦 Filtrerat på tillgängliga: ${filteredDJSound.length} items`);
        }

        // Uppdatera signalen
        this.djsound.set(filteredDJSound);
        this.isLoading.set(false);
        console.log("🎧 DJSOUND AFTER SET:", this.djsound().length, "items");
        
        if (Object.keys(this.activeFilters).length > 0) {
          console.log("🎯 Aktiva filter:", this.activeFilters);
        }

        // Initiera selectedImages, kalendrar, bokade datum
        this.djsound().forEach(item => {
          this.selectedImages[item.id] = item.mainImage;
          this.currentMonth[item.id] = new Date();
          this.selectedDatesMap[item.id] = new Set();
          this.bookedDatesMap[item.id] = this.getBookedDatesForProduct(item.id);
          this.updateCalendar(item.id);
        });

        // Testa bildladdning - bara för DJ & Sound produkter
        const djsoundOnly = this.djsound().filter(d => d.category === 'DJ & Sound');
        console.log(`🔍 Testar bilder för ${djsoundOnly.length} DJ & Sound produkter:`);

        djsoundOnly.forEach(item => {
          console.log(`   ${item.title}: ${item.mainImage}`);
          this.testImageLoad(item.mainImage, item.title, true);
          
          item.thumbnails.forEach((thumb, idx) => {
            this.testImageLoad(thumb, `${item.title} thumb ${idx}`, true);
          });
        });

        // För andra kategorier, logga bara en gång
        const nonDJSound = this.djsound().filter(d => d.category !== 'DJ & Sound');
        if (nonDJSound.length > 0) {
          console.log(`📊 ${nonDJSound.length} items i andra kategorier`);
        }
      },
      error: (err) => {
        console.error("❌ Failed to fetch equipment from backend:", err);
        this.isLoading.set(false);
      }
    });
  }

  //5.  🔥🔥🔥 NY METOD - HÄMTA BOKADE DATUM FRÅN BACKEND
  private async loadBookedDates(): Promise<void> {
  const currentDjsound = this.djsound();
  //batchSize= antalet parallella anrop görs samtidigt. dela upp kamerorna grupp om 3.
  //varje grupp gör en parallell anrop.
  const batchSize = 3; // Justera efter behov (t.ex. 3 eller 5)

  for (let i = 0; i < currentDjsound.length; i += batchSize) {
    const batch = currentDjsound.slice(i, i + batchSize);

    // Skapa en promise för varje kamera i batchen
    const promises = batch.map(async djsound => {
      try {
        const bookings: any[] = await firstValueFrom(
          this.equipmentService.getEquipmentBookings(djsound.equip_id)
        );

        // Extrahera alla bokade datum 
        const bookedDates = this.extractBookedDates(bookings);

        // Spara och uppdatera kalendern
        this.bookedDatesMap[djsound.id] = [...new Set(bookedDates)];
        this.updateCalendar(djsound.id);

        console.log(`📅 Bokade datum för ${djsound.title}:`, this.bookedDatesMap[djsound.id]);
      } catch (err) {
        console.error(`❌ Kunde inte hämta bokningar för ${djsound.title}:`, err);
      }
    });

    // Vänta på att hela batchen är klar
    await Promise.all(promises);

    // Pausa innan nästa batch (om det finns fler)
    if (i + batchSize < currentDjsound.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
}

//hjälpmetod för att extrahera datum
  private extractBookedDates(bookings: any[]): string[] {
    return bookings.map(booking => {
      const start = new Date(booking.start_time);
      const end = new Date(booking.end_time);
      const dates: string[] = [];
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        dates.push(this.formatDate(d));
      }
      return dates;
    }).flat();
  }

  // Metod för att uppdatera filter (om du vill ha filter-kontroller i UI)
  updateFilter(filterName: string, value: any): void {
    // Skapa nya queryParams
    const queryParams = { ...this.activeFilters, [filterName]: value };
    
    // Ta bort filter om värdet är tomt
    if (value === null || value === '' || value === undefined) {
      delete queryParams[filterName];
    }
    
    console.log('Filter uppdaterat:', queryParams);
    // Här skulle du navigera med nya queryParams via router
  }

  // Hjälpmetod för att testa bildladdning
  testImageLoad(url: string, label: string, expectImage: boolean = true): void {
    const img = new Image();
    img.onload = () => {
      if (expectImage) {
        console.log(`✅ ${label} - LADDADES OK`);
      }
    };
    img.onerror = () => {
      if (expectImage && !url.includes('data:image')) {
        console.error(`❌ ${label} - KUNDE INTE LADDAS: ${url}`);
      }
    };
    img.src = url;
  }

  // Hantera bildfel i template
  onImageError(event: any, itemId: number): void {
    console.warn(`Image failed to load for product ${itemId}, using placeholder`);
    event.target.src = this.PLACEHOLDER;
    if (this.selectedImages[itemId] === event.target.src) {
      this.selectedImages[itemId] = this.PLACEHOLDER;
    }
  }

  selectImage(itemId: number, image: string): void {
    this.selectedImages[itemId] = image;
  }

  // Simulera bokade datum från databas/backend
  private getBookedDatesForProduct(productId: number): string[] {
    const bookedDates: { [key: number]: string[] } = {
      1: ['2025-02-20', '2025-02-21', '2025-02-22', '2025-03-05', '2025-03-06'],
      2: ['2025-02-18', '2025-02-19', '2025-03-10', '2025-03-11', '2025-03-12']
    };
    return bookedDates[productId] || [];
  }

  // Kalender-metoder (oförändrade)
  getMonthYear(itemId: number): string {
    const date = this.currentMonth[itemId];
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

  updateCalendar(itemId: number): void {
    this.calendarDaysMap[itemId] = this.getCalendarDays(itemId);
  }

  toggleDate(itemId: number, day: CalendarDay): void {
    if (!day.isCurrentMonth || day.status === 'booked' || day.status === 'disabled') {
      return;
    }
    
    const dateString = this.formatDate(day.date);
    
    if (this.selectedDatesMap[itemId].has(dateString)) {
      this.selectedDatesMap[itemId].delete(dateString);
      day.status = 'available';
    } else {
      this.selectedDatesMap[itemId].add(dateString);
      day.status = 'selected';
    }

    this.calendarDaysMap[itemId] = [...this.calendarDaysMap[itemId]];
  }

  formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  getSelectedDates(itemId: number): string[] {
    return Array.from(this.selectedDatesMap[itemId] || []).sort();
  }

  getTotalPrice(itemId: number): number {
    const currentDJSound = this.djsound();
    const item = currentDJSound.find(i => i.id === itemId);
    const selectedDays = this.getSelectedDates(itemId).length;
    return item ? item.pricePerDay * selectedDays : 0;
  }

 addToCart(item: DJSoundProduct): void {
  const selectedDates = this.getSelectedDates(item.id);
  if (selectedDates.length === 0) {
    alert('Please select dates first');
    return;
  }
  if (item.available && selectedDates.length > 0) {
    const selectedDays = selectedDates.length;
    const startDate = new Date(selectedDates[0]);
    
    // Ensure endDate > startDate (if one day, set endDate to next day)
    let endDate: Date;
    if (selectedDays === 1) {
      endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 1);
    } else {
      endDate = new Date(selectedDates[selectedDays - 1]);
    }

    const cartItem = {
      equipmentId: Number(item.equip_id),      // optional numeric ID (if needed)
      equipmentUuid: String(item.equip_id),    // actual UUID from backend
      equipmentName: item.title,
      pricePerDay: item.pricePerDay,           // ensure item has pricePerDay
      selectedDays: selectedDays,
      startDate: startDate,
      endDate: endDate,
      type:'equipment' as const
    };

      this.cartService.addToCart(cartItem);
      console.log('✅ Added to cart:', cartItem);
    }
  }

}