import { environment } from '../../../environments/environment';
import { Component, OnInit, signal, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { EquipmentService } from '../../services/equipment.service';
import { Equipment } from '../../models/equipment.model';
import { SocketService } from '../../services/socket.service';
import { Subscription } from 'rxjs';  //För att hantera prenumerationer
import { CartIconComponent } from '../../components/cart-icon/cart-icon';
import { NotificationService } from '../../services/notification.service';
import { firstValueFrom } from 'rxjs';
import { CartService } from '../../services/cart.service';


interface LensProduct {
  id: number;
  equip_id: string;
  title: string;
  description: string;
  artNr: string;
  available: boolean;
  pricePerHour: number;
  pricePerDay: number;
  mainImage: string;
  thumbnails: string[];
  category: string;
}

// Calendar-related interfaces
interface CalendarDay {
  dayNumber: number;
  date: Date;
  isCurrentMonth: boolean;
  status: 'available' | 'selected' | 'booked' | 'disabled';
}

@Component({
  selector: 'app-lenses',
  standalone: true,
  imports: [CommonModule, CartIconComponent],
  templateUrl: './lenses.html',
  styleUrl: './lenses.css',
})


export class Lenses implements OnInit, OnDestroy {

  //läggs till loading signal
  isLoading = signal<boolean>(true);

  // Använd signal för reaktivitet
  lenses = signal<LensProduct[]>([]);
  selectedImages: { [key: number]: string } = {};

  // Filter state från queryParams
  activeFilters: any = {};

  // Kalender-relaterade properties
  weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  currentMonth: { [key: number]: Date } = {};
  selectedDatesMap: { [key: number]: Set<string> } = {};
  bookedDatesMap: { [key: number]: string[] } = {};
  calendarDaysMap: { [key: number]: CalendarDay[] } = {};

  // 🔥🔥🔥 NYA PROPERTIES FÖR SOCKET 🔥🔥🔥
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

    // Hämta kategori från route data
    const categoryFromData = this.route.snapshot.data['category'];
    
    // Lyssna på queryParams för filter
    this.route.queryParams.subscribe(params => {
      this.activeFilters = params;
      
      // Prioritera queryParams, fallback till route data
      const category = params['category'] || categoryFromData;
      
      console.log("🔍 Lenses - queryParams mottagna:", params);
      console.log("🔍 Lenses - kategori från route data:", categoryFromData);
      console.log("🔍 Lenses - slutlig kategori:", category);

      // Ladda linser med aktuella filter
      this.loadLenses(category);
    });
  }

  // 🔥🔥🔥 NY METOD FÖR SOCKET-LYSSNARE 🔥🔥🔥
  private setupSocketListeners(): void {
    console.log("🎧 Lenses - startar socket-lyssnare");

    // Lyssna på nya bokningar
    this.socketSubscriptions.push(
      this.socketService.onBookingCreated().subscribe(data => {
        console.log("🔔 Lenses fick booking-created:", data);
        
        // Kolla om notisen gäller Lenses
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Ny bokning: ${data.message}`);
          this.refreshData(); // Ladda om data för att uppdatera kalendrar
        }
      })
    );

    // Lyssna på uppdaterade bokningar
    this.socketSubscriptions.push(
      this.socketService.onBookingUpdated().subscribe(data => {
        console.log("🔄 Lenses fick booking-updated:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Bokning uppdaterad: ${data.message}`);
          this.refreshData();
        }
      })
    );

    // Lyssna på borttagna bokningar
    this.socketSubscriptions.push(
      this.socketService.onBookingDeleted().subscribe(data => {
        console.log("🗑️ Lenses fick booking-deleted:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Bokning borttagen`);
          this.refreshData();
        }
      })
    );

    // Lyssna på utrustningsuppdateringar (admin)
    this.socketSubscriptions.push(
      this.socketService.onEquipmentUpdate().subscribe(data => {
        console.log("📦 Lenses fick equipment-updated:", data);
        if (data.equipment?.category === 'Lenses') {
          this.showNotification(`Utrustning uppdaterad: ${data.equipment.name}`);
          this.refreshData();
        }
      })
    );
  }

  //🔥🔥🔥 HJÄLPMETOD FÖR ATT KOLLA OM NOTISEN ÄR RELEVANT 🔥🔥🔥
  private isRelevantBooking(data: any): boolean {
    // Kolla om bokningen gäller Lenses
    // Detta beror på hur ditt data ser ut från backend
    if (data.booking?.category === 'Lenses') return true;
    if (data.booking?.equipment?.category === 'Lenses') return true;
    
    // Kolla om någon av de aktuella produkterna påverkas
    const currentProducts = this.lenses();
    if (data.booking?.equipment_id) {
      return currentProducts.some(p => p.equip_id === data.booking.equipment_id);
    }
    
    return false;
  }

  // 🔥🔥🔥 UPPDATERA DATA EFTER NOTIS 🔥🔥🔥
  private refreshData(): void {
    console.log("🔄 Lenses - laddar om data efter notis");
    // Hämta nuvarande kategori och ladda om
    const currentCategory = this.route.snapshot.queryParams['category'] || 
                            this.route.snapshot.data['category'];
    this.loadLenses(currentCategory);
  }

  // 🔥🔥🔥 VISA NOTIS I UI 🔥🔥🔥
  private showNotification(message: string): void {

     // Använd NotificationService för att visa notisen
     this.notificationService.info(message, 5000);
  }

  // 🔥🔥🔥 RENSA PRENUMERATIONER VID DESTROY 🔥🔥🔥
  ngOnDestroy(): void {
    console.log("🎧 Lenses - stänger ner socket-prenumerationer");
    this.socketSubscriptions.forEach(sub => sub.unsubscribe());
  }

  // 🔥 Separera datainsamling i egen metod med filterparametrar
  private loadLenses(category: string): void {

    //börja ladda
    this.isLoading.set(true);

    this.equipmentService.getAllEquipment().subscribe({
      next: (data: Equipment[]) => {
        console.log("📦 RAW DATA FROM BACKEND (Lenses):", data.length, "items");
        
        // Mappa backend-data till frontend-modell
        const mapped = data.map((item, index) => {
          const baseUrl = environment.backendUrl;
          
          // Hantera pris - använd price_per_day direkt från databasen
          let pricePerDay = 0;
          if (item.price_per_day) {
            pricePerDay = Number(item.price_per_day);
          }
          
          // Hantera main_image
          let mainImageUrl = this.PLACEHOLDER;
          
          if (item.main_image) {
            const cleanPath = item.main_image.replace(/^\/+/, '');
            mainImageUrl = `${baseUrl}/${cleanPath}`;
          } else if (item.thumbnails && Array.isArray(item.thumbnails) && item.thumbnails.length > 0) {
            const firstThumb = item.thumbnails[0].replace(/^\/+/, '');
            mainImageUrl = `${baseUrl}/${firstThumb}`;
          }
          
          // Hantera thumbnails
          let thumbnailsUrls: string[] = [];
          if (mainImageUrl !== this.PLACEHOLDER) {
            thumbnailsUrls = [mainImageUrl];
          } else {
            thumbnailsUrls = [this.PLACEHOLDER];
          }

          return {
            id: index + 1,
            equip_id: item.equip_id,
            title: item.name,
            description: item.description || 'No description available',
            artNr: item.art_nr || `ART-${index + 1}`,
            available: item.quantity > 0,
            pricePerHour: 0,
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

        // Filtrera på kategori
        let filteredLenses = mapped;
        
        if (category) {
          filteredLenses = mapped.filter(item => {
            const match = item.category?.toLowerCase() === category.toLowerCase();
            console.log(`Jämför: ${item.category} === ${category} = ${match}`);
            return match;
          });
          console.log(`🎯 Filtrerade på kategori "${category}": ${filteredLenses.length} items`);
        } else {
          console.log("⚠️ Ingen kategori angiven - visar ALL utrustning");
        }

        // 🔥 Applicera ytterligare filter från queryParams
        // Exempel: ?minPrice=100&maxPrice=500&search=prime
        if (this.activeFilters['minPrice']) {
          const minPrice = Number(this.activeFilters['minPrice']);
          filteredLenses = filteredLenses.filter(l => l.pricePerDay >= minPrice);
        }
        
        if (this.activeFilters['maxPrice']) {
          const maxPrice = Number(this.activeFilters['maxPrice']);
          filteredLenses = filteredLenses.filter(l => l.pricePerDay <= maxPrice);
        }
        
        if (this.activeFilters['search']) {
          const searchTerm = this.activeFilters['search'].toLowerCase();
          filteredLenses = filteredLenses.filter(l => 
            l.title.toLowerCase().includes(searchTerm) || 
            l.description.toLowerCase().includes(searchTerm)
          );
        }

        // Uppdatera signalen
        this.lenses.set(filteredLenses);
        this.isLoading.set(false);
        console.log("🔦 LENSES AFTER SET:", this.lenses().length, "items");
        if (Object.keys(this.activeFilters).length > 0) {
          console.log("🎯 Aktiva filter:", this.activeFilters);
        }

        // Initiera selectedImages, kalendrar, bokade datum
        this.lenses().forEach(item => {
          this.selectedImages[item.id] = item.mainImage;
          this.currentMonth[item.id] = new Date();
          this.selectedDatesMap[item.id] = new Set();
          this.bookedDatesMap[item.id] = this.getBookedDatesForProduct(item.id);
          this.updateCalendar(item.id);
        });

        // Testa bildladdning för Lenses
        console.log(`🎯 Testar bilder för ${this.lenses().length} produkter:`);
        this.lenses().forEach(item => {
          console.log(`📷 ${item.title}: ${item.mainImage}`);
          this.testImageLoad(item.mainImage, item.title);
        });
      },
      error: (err) => {
        console.error("❌ Failed to fetch equipment from backend:", err);
        this.isLoading.set(false);
      }
    });
  }

  //5.  🔥🔥🔥 NY METOD - HÄMTA BOKADE DATUM FRÅN BACKEND
  private async loadBookedDates(): Promise<void> {
  const currentLenses = this.lenses();
  //batchSize= antalet parallella anrop görs samtidigt. dela upp kamerorna grupp om 3.
  //varje grupp gör en parallell anrop.
  const batchSize = 3; // Justera efter behov (t.ex. 3 eller 5)

  for (let i = 0; i < currentLenses.length; i += batchSize) {
    const batch = currentLenses.slice(i, i + batchSize);

    // Skapa en promise för varje kamera i batchen
    const promises = batch.map(async lense => {
      try {
        const bookings: any[] = await firstValueFrom(
          this.equipmentService.getEquipmentBookings(lense.equip_id)
        );

        // Extrahera alla bokade datum 
        const bookedDates = this.extractBookedDates(bookings);

        // Spara och uppdatera kalendern
        this.bookedDatesMap[lense.id] = [...new Set(bookedDates)];
        this.updateCalendar(lense.id);

        console.log(`📅 Bokade datum för ${lense.title}:`, this.bookedDatesMap[lense.id]);
      } catch (err) {
        console.error(`❌ Kunde inte hämta bokningar för ${lense.title}:`, err);
      }
    });

    // Vänta på att hela batchen är klar
    await Promise.all(promises);

    // Pausa innan nästa batch (om det finns fler)
    if (i + batchSize < currentLenses.length) {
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

  // 🔥 Metod för att uppdatera filter (om du vill ha filter-kontroller i UI)
  updateFilter(filterName: string, value: any): void {
    // Uppdatera queryParams
    const queryParams = { ...this.activeFilters, [filterName]: value };
    
    // Ta bort filter om värdet är tomt
    if (value === null || value === '' || value === undefined) {
      delete queryParams[filterName];
    }
    
    console.log('Filter uppdaterat:', queryParams);
    // Här skulle du navigera med nya queryParams
  }

  // Hjälpmetod för att testa bildladdning
  testImageLoad(url: string, label: string): void {
    const img = new Image();
    img.onload = () => console.log(`✅ ${label} - LADDADES OK`);
    img.onerror = () => console.warn(`⚠️ ${label} - kunde inte laddas: ${url}`);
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

  // Simulera bokade datum från databas/backend
  private getBookedDatesForProduct(productId: number): string[] {
    const bookedDates: { [key: number]: string[] } = {
      1: ['2025-02-20', '2025-02-21', '2025-02-22', '2025-03-05', '2025-03-06'],
      2: ['2025-02-18', '2025-02-19', '2025-03-10', '2025-03-11', '2025-03-12']
    };
    return bookedDates[productId] || [];
  }

  /**
   * selectImage
   * Klick på thumbnail → uppdatera mainImage och hämta senaste data från backend
   */
  selectImage(itemId: number, image: string): void {
    // Byt main image direkt
    this.selectedImages[itemId] = image;

    // Hitta produkt i lenses array
    const currentLenses = this.lenses();
    const index = currentLenses.findIndex(d => d.id === itemId);
    if (index === -1) return;

    const equipmentId = currentLenses[index].equip_id;

    // ANVÄND EQUIPMENT SERVICE FÖR ATT HÄMTA UPPDATERAD DATA
    this.equipmentService.getEquipmentById(equipmentId).subscribe({
      next: (updated: Equipment) => {
        // Skapa en uppdaterad array
        const updatedLenses = [...currentLenses];
        const baseUrl = environment.backendUrl;
        
        // Uppdatera objektet i listan
        updatedLenses[index] = {
          ...updatedLenses[index],
          title: updated.name,
          description: updated.description,
          artNr: updated.art_nr || `ART-${itemId}`,
          pricePerHour: 0,
          pricePerDay: Number(updated.price_per_day),
          available: updated.quantity > 0,
          mainImage: updated.main_image 
            ? `${baseUrl}/${updated.main_image.replace(/^\/+/, '')}` 
            : updatedLenses[index].mainImage,
          thumbnails: updated.thumbnails?.length 
            ? updated.thumbnails.map((t: string) => `${baseUrl}/${t.replace(/^\/+/, '')}`)
            : updatedLenses[index].thumbnails
        };

        // Uppdatera signalen
        this.lenses.set(updatedLenses);
        
        // Uppdatera main image för UI
        this.selectedImages[itemId] = updatedLenses[index].mainImage;
      },
      error: (err) => {
        console.error("Failed to fetch updated product:", err);
      }
    });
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
    const currentLenses = this.lenses();
    const item = currentLenses.find(i => i.id === itemId);
    const selectedDays = this.getSelectedDates(itemId).length;
    return item ? item.pricePerDay * selectedDays : 0;
  }

 addToCart(item: LensProduct): void {
  const selectedDates = this.getSelectedDates(item.id);
  if (!item.available || selectedDates.length === 0) return;

  const selectedDays = selectedDates.length;
  const startDate = new Date(selectedDates[0]);

  // 🔥 Ensure endDate > startDate (database constraint)
  let endDate: Date;
  if (selectedDays === 1) {
    endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 1); // next day at same time
  } else {
    endDate = new Date(selectedDates[selectedDays - 1]);
  }

  // Use the actual UUID from the backend (equip_id)
  const equipmentUuid = item.equip_id ?? String(item.id); // fallback if equip_id missing

  const cartItem = {
    equipmentId: Number(item.id),          // optional numeric ID (local)
      equipmentUuid: equipmentUuid,          // UUID string
      equipmentName: item.title,
      pricePerDay: item.pricePerDay,         // must be defined in LensProduct
      selectedDays: selectedDays,
      startDate: startDate,
      endDate: endDate,
      type:'equipment' as const
    };

    this.cartService.addToCart(cartItem);
    console.log('✅ Added to cart:', cartItem);
  }
  
}