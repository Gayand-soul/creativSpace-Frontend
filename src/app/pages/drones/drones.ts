import { environment } from '../../../environments/environment';
import { Component, OnInit, signal, OnDestroy, inject} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { EquipmentService } from '../../services/equipment.service';
import { Equipment } from '../../models/equipment.model';
import { SocketService } from '../../services/socket.service';
import { Subscription } from 'rxjs';
import { CartIconComponent } from '../../components/cart-icon/cart-icon';
import { NotificationService } from '../../services/notification.service';
import { firstValueFrom } from 'rxjs';
import { CartService } from '../../services/cart.service';


interface DroneProduct {
  id: number;  // frontend id
  equip_id: string;    // backend uuid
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
  selector: 'app-drones',
  standalone: true,
  imports: [CommonModule, CartIconComponent],
  templateUrl: './drones.html',
  styleUrl: './drones.css',
})

export class Drones implements OnInit, OnDestroy {

  //Loading signal 
  isLoading = signal<boolean>(true);
  // Använd signal för reaktivitet
  drones = signal<DroneProduct[]>([]);
  selectedImages: { [key: number]: string } = {};

  // Filter state från queryParams
  activeFilters: any = {};

  // Kalender-relaterade properties
  weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  currentMonth: { [key: number]: Date } = {};
  selectedDatesMap: { [key: number]: Set<string> } = {};
  bookedDatesMap: { [key: number]: string[] } = {};
  calendarDaysMap: { [key: number]: CalendarDay[] } = {};

  // 🔥🔥🔥 SOCKET PROPERTIES 🔥🔥🔥
  private socketSubscriptions: Subscription[] = [];
  
   private cartService = inject(CartService);

  // Placeholder som data-URL (ingen fil behövs)
  private PLACEHOLDER = 'data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\' viewBox=\'0 0 200 200\'%3E%3Crect width=\'200\' height=\'200\' fill=\'%23f0f0f0\'/%3E%3Ctext x=\'50\' y=\'115\' font-family=\'Arial\' font-size=\'14\' fill=\'%23999\'%3EI%3C/text%3E%3C/svg%3E';

  constructor(
    public route: ActivatedRoute,
    private equipmentService: EquipmentService,
    private socketService: SocketService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.setupSocketListeners();

    const categoryFromData = this.route.snapshot.data['category'];

    this.route.queryParams.subscribe(params => {
      this.activeFilters = params;
      const category = params['category'] || categoryFromData;
      
      console.log("🔍 Drones - alla queryParams:", params);
      console.log("🔍 Kategori från URL:", params['category']);
      console.log("🔍 Kategori från route data:", categoryFromData);
      console.log("🔍 Slutlig kategori:", category);

      this.loadDrones(category);
    });
  }

  private setupSocketListeners(): void {
    console.log("🎧 Drones - startar socket-lyssnare");

    this.socketSubscriptions.push(
      this.socketService.onBookingCreated().subscribe(data => {
        console.log("🔔 Drones fick booking-created:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Ny bokning: ${data.message}`);
          this.refreshData();
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.onBookingUpdated().subscribe(data => {
        console.log("🔄 Drones fick booking-updated:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Bokning uppdaterad: ${data.message}`);
          this.refreshData();
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.onBookingDeleted().subscribe(data => {
        console.log("🗑️ Drones fick booking-deleted:", data);
        
        if (data.type === 'equipment' && this.isRelevantBooking(data)) {
          this.showNotification(`Bokning borttagen`);
          this.refreshData();
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.onEquipmentUpdate().subscribe(data => {
        console.log("📦 Drones fick equipment-updated:", data);
        if (data.equipment?.category === 'Drones') {
          this.showNotification(`Utrustning uppdaterad: ${data.equipment.name}`);
          this.refreshData();
        }
      })
    );
  }

  private isRelevantBooking(data: any): boolean {
    if (data.booking?.category === 'Drones') return true;
    if (data.booking?.equipment?.category === 'Drones') return true;
    
    const currentProducts = this.drones();
    if (data.booking?.equipment_id) {
      return currentProducts.some(p => p.equip_id === data.booking.equipment_id);
    }
    
    return false;
  }

  private refreshData(): void {
    console.log("🔄 Drones - laddar om data efter notis");
    const currentCategory = this.route.snapshot.queryParams['category'] || 
                            this.route.snapshot.data['category'];
    this.loadDrones(currentCategory);
  }

   private showNotification(message: string): void {

     // Använd NotificationService för att visa notisen
     this.notificationService.info(message, 5000);
  }

  ngOnDestroy(): void {
    console.log("🎧 Drones - stänger ner socket-prenumerationer");
    this.socketSubscriptions.forEach(sub => sub.unsubscribe());
  }

  private loadDrones(category: string): void {
    this.isLoading.set(true);

    this.equipmentService.getAllEquipment().subscribe({
      next: (data: Equipment[]) => {
        console.log("📦 RAW DATA FROM BACKEND:", data.length, "items");
        // Logga varje drönares thumbnails
        data.forEach(item => {
          if (item.category === 'Drones') {
            console.log(`🔍 Drönare: ${item.name}`, {
              main_image: item.main_image,
              thumbnails: item.thumbnails,
              hasThumbnails: item.thumbnails ? item.thumbnails.length : 0
            });
          }
        });

        const mapped = data.map((item, index) => {
          const baseUrl = environment.backendUrl;

          let pricePerDay = 0;
          if (item.price_per_day) {
            pricePerDay = Number(item.price_per_day);
          }
          
          // 🔥🔥🔥 FÖRBÄTTRAD BILDHANTERING - SAMMA SOM I cameras.ts 🔥🔥🔥
          let mainImageUrl = this.PLACEHOLDER;
          let thumbnailsUrls: string[] = [];

          // Steg 1: Försök med thumbnails först
          if (item.thumbnails && Array.isArray(item.thumbnails) && item.thumbnails.length > 0) {
            
            thumbnailsUrls = item.thumbnails.map((thumb: string) => {
              const cleanThumbPath = thumb.replace(/^\/+/, '');
              return `${baseUrl}/${cleanThumbPath}`;
            });

            mainImageUrl = thumbnailsUrls[0];

            console.log(`📸 Bilder för ${item.name}:`, {
              antal: thumbnailsUrls.length,
              första: mainImageUrl,
              alla: thumbnailsUrls
            });
          } 
          // Steg 2: Fallback till main_image
          else if (item.main_image) {
            const cleanPath = item.main_image.replace(/^\/+/, '');
            mainImageUrl = `${baseUrl}/${cleanPath}`;
            thumbnailsUrls = [mainImageUrl];
          } 
          // Steg 3: Ingen bild - placeholder
          else {
            thumbnailsUrls = [this.PLACEHOLDER];
          }

          return {
            id: index + 1,
            equip_id: item.equip_id,
            title: item.name,
            description: item.description,
            artNr: item.art_nr || `ART-${index + 1}`,
            available: item.quantity > 0,
            pricePerHour: 0,
            pricePerDay: pricePerDay,
            mainImage: mainImageUrl,
            thumbnails: thumbnailsUrls,
            category: item.category
          };
        });

        console.log("📋 MAPPED DATA med priser:", mapped.map(m => ({
          title: m.title,
          pricePerDay: m.pricePerDay,
          hasImage: m.mainImage !== this.PLACEHOLDER,
          imageUrl: m.mainImage
        })));

        let filteredDrones = mapped;
        
        if (category) {
          filteredDrones = mapped.filter(item => {
            const match = item.category === category;
            console.log(`Jämför kategori: ${item.category} === ${category} = ${match}`);
            return match;
          });
          console.log(`Filtrerade på kategori "${category}": ${filteredDrones.length} items`);
        }

        if (this.activeFilters['minPrice']) {
          const minPrice = Number(this.activeFilters['minPrice']);
          filteredDrones = filteredDrones.filter(d => d.pricePerDay >= minPrice);
        }
        
        if (this.activeFilters['maxPrice']) {
          const maxPrice = Number(this.activeFilters['maxPrice']);
          filteredDrones = filteredDrones.filter(d => d.pricePerDay <= maxPrice);
        }
        
        if (this.activeFilters['search']) {
          const searchTerm = this.activeFilters['search'].toLowerCase();
          filteredDrones = filteredDrones.filter(d => 
            d.title.toLowerCase().includes(searchTerm) || 
            d.description.toLowerCase().includes(searchTerm)
          );
        }

        if (this.activeFilters['available'] === 'true') {
          filteredDrones = filteredDrones.filter(d => d.available);
        }

        this.drones.set(filteredDrones);
        
        // Initiera kalendrar
        this.drones().forEach(item => {
          this.selectedImages[item.id] = item.mainImage;
          this.currentMonth[item.id] = new Date();
          this.selectedDatesMap[item.id] = new Set();
          this.bookedDatesMap[item.id] = []; // Börja med tom array
          this.updateCalendar(item.id);
        });

        // 🔥🔥🔥 Ladda riktiga bokningar
        this.loadBookedDates();

        this.isLoading.set(false);
        console.log("🚁 DRONES AFTER SET:", this.drones().length, "items");
        
        if (Object.keys(this.activeFilters).length > 0) {
          console.log("🎯 Aktiva filter:", this.activeFilters);
        }

        const dronesOnly = this.drones().filter(d => d.category === 'Drones');
        console.log(`🔍 Testar bilder för ${dronesOnly.length} drönare:`);

        dronesOnly.forEach(item => {
          console.log(`   ${item.title}: ${item.mainImage}`);
          this.testImageLoad(item.mainImage, item.title, true);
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
  const currentDrones = this.drones();
  //batchSize= antalet parallella anrop görs samtidigt. dela upp kamerorna grupp om 3.
  //varje grupp gör en parallell anrop.
  const batchSize = 3; // Justera efter behov (t.ex. 3 eller 5)

  for (let i = 0; i < currentDrones.length; i += batchSize) {
    const batch = currentDrones.slice(i, i + batchSize);

    // Skapa en promise för varje kamera i batchen
    const promises = batch.map(async drone => {
      try {
        const bookings: any[] = await firstValueFrom(
          this.equipmentService.getEquipmentBookings(drone.equip_id)
        );

        // Extrahera alla bokade datum 
        const bookedDates = this.extractBookedDates(bookings);

        // Spara och uppdatera kalendern
        this.bookedDatesMap[drone.id] = [...new Set(bookedDates)];
        this.updateCalendar(drone.id);

        console.log(`📅 Bokade datum för ${drone.title}:`, this.bookedDatesMap[drone.id]);
      } catch (err) {
        console.error(`❌ Kunde inte hämta bokningar för ${drone.title}:`, err);
      }
    });

    // Vänta på att hela batchen är klar
    await Promise.all(promises);

    // Pausa innan nästa batch (om det finns fler)
    if (i + batchSize < currentDrones.length) {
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


  updateFilter(filterName: string, value: any): void {
    const queryParams = { ...this.activeFilters, [filterName]: value };
    
    if (value === null || value === '' || value === undefined) {
      delete queryParams[filterName];
    }
    
    console.log('Filter uppdaterat:', queryParams);
  }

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
      } else if (!url.includes('data:image') && !expectImage) {
        console.log(`ℹ️ ${label} - Ingen bild förväntad (men fanns URL): ${url}`);
      }
    };
    img.src = url;
  }

  onImageError(event: any, itemId: number): void {
    console.warn(`Image failed to load for product ${itemId}, using placeholder`);
    event.target.src = this.PLACEHOLDER;
    if (this.selectedImages[itemId] === event.target.src) {
      this.selectedImages[itemId] = this.PLACEHOLDER;
    }
  }

  selectImage(itemId: number, image: string): void {
    this.selectedImages[itemId] = image;

    const currentDrones = this.drones();
    const index = currentDrones.findIndex(d => d.id === itemId);
    if (index === -1) return;

    const equipmentId = currentDrones[index].equip_id;

    this.equipmentService.getEquipmentById(equipmentId).subscribe({
      next: (updated: Equipment) => {
        const updatedDrones = [...currentDrones];
        const baseUrl = environment.backendUrl;
        
        updatedDrones[index] = {
          ...updatedDrones[index],
          title: updated.name,
          description: updated.description,
          artNr: updated.art_nr || `ART-${itemId}`, 
          pricePerHour: 0,
          pricePerDay: Number(updated.price_per_day),
          available: updated.quantity > 0,
          mainImage: updated.thumbnails?.length 
            ? `${baseUrl}/${updated.thumbnails[0].replace(/^\/+/, '')}`
            : (updated.main_image 
              ? `${baseUrl}/${updated.main_image.replace(/^\/+/, '')}` 
              : updatedDrones[index].mainImage),
          thumbnails: updated.thumbnails?.length 
            ? updated.thumbnails.map((t: string) => `${baseUrl}/${t.replace(/^\/+/, '')}`)
            : updatedDrones[index].thumbnails
        };

        this.drones.set(updatedDrones);
        this.selectedImages[itemId] = updatedDrones[index].mainImage;
      },
      error: (err) => {
        console.error("Failed to fetch updated product:", err);
      }
    });
  }

  private getBookedDatesForProduct(productId: number): string[] {
    const bookedDates: { [key: number]: string[] } = {
      1: ['2025-02-20', '2025-02-21', '2025-02-22', '2025-03-05', '2025-03-06'],
      2: ['2025-02-18', '2025-02-19', '2025-03-10', '2025-03-11', '2025-03-12']
    };
    return bookedDates[productId] || [];
  }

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
    const currentDrones = this.drones();
    const item = currentDrones.find(i => i.id === itemId);
    const selectedDays = this.getSelectedDates(itemId).length;
    return item ? item.pricePerDay * selectedDays : 0;
  }

  addToCart(item: DroneProduct): void {
  const selectedDates = this.getSelectedDates(item.id);
  
  if (selectedDates.length === 0) {
    alert('Please select dates first');
    return;
  }
  
  if (!item.available) return;

  const selectedDays = selectedDates.length;
  const startDate = new Date(selectedDates[0]);
  
  // 🔥 Fix: ensure endDate > startDate
  let endDate: Date;
  if (selectedDays === 1) {
    endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 1);   // next day at same time
  } else {
    endDate = new Date(selectedDates[selectedDays - 1]);
  }

  const cartItem = {
    equipmentId: Number(item.equip_id),      // numeric ID (if needed)
    equipmentUuid: String(item.equip_id),    // 🔥 use actual UUID from backend
    equipmentName: item.title,
    pricePerDay: item.pricePerDay,
    selectedDays: selectedDays,
    startDate: startDate,
    endDate: endDate,
    type:'equipment' as const
  };
  
    this.cartService.addToCart(cartItem);
    console.log('✅ Added to cart:', cartItem);
  }
}