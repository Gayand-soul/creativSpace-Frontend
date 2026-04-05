import { Injectable, Optional } from "@angular/core";
import { Observable } from "rxjs";
import { ErrorType } from "../enums/error-type.enum";
import { ErrorMessage } from "../models/error-message.interface";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../environments/environment";
import { throwError } from "rxjs";
import { Router } from "@angular/router";
import { AuthService } from "./auth.service";
import { NotificationService } from "./notification.service";




@Injectable({
    providedIn: 'root'
})


export class ErrorHandlerService {

    constructor(
        private http: HttpClient,  // Obligatorisk ✅
        private router: Router,     // Obligatorisk ✅
        private notificationService: NotificationService,  // Obligatorisk ✅
        @Optional() private authService?: AuthService, // Viktigt!Optional fil måste komma efter Obligatorisk!!
    ) { }

    /**
     * Huvudmetod för att hantera alla fel i applikationen
     * @param error - Felet som uppstått (kan vara HttpErrorResponse, Error, eller string)
     * @returns Observable som kastar felet vidare
     */
    handleError(error: any): Observable<never> {
        // 1. Logga felet för debugging
        this.logError(error);
        
        // 2. Bestäm feltyp och skapa användarvänligt meddelande
        const errorMessage = this.createErrorMessage(error);
        
        // 3. Här skickar vi till NotificationService 
        if (errorMessage.showGlobally) {
            this.notificationService.error(errorMessage.userMessage);
        }
        
        // 4. Returnera felet så att komponenter kan hantera det vid behov
        return throwError(() => errorMessage);
    }

    /**
     * Loggar felet - i utvecklingsmiljö till konsol, i produktion till backend
     */
    private logError(error: any): void {
        // I utveckling: logga till konsol
        if (!environment.production) {
            console.error('Error caught in ErrorHandlerService:', error);
        }
        
        // I produktion: skicka till backend för logging
        if (environment.production) {
            this.sendErrorToBackend(error);
        }
    }

    /**
     * Skickar fel till backend för logging och monitoring
     */
    private sendErrorToBackend(error: any): void {
        try {
            // Skapa ett strukturerat felobjekt att skicka
            const errorLog = {
                message: error.message || error.toString(),
                stack: error.stack,
                status: error.status,
                statusText: error.statusText,
                url: error.url,
                method: error.config?.method,
                timestamp: new Date().toISOString(),
                userId: this.getCurrentUserId(),
                userAgent: navigator.userAgent,
                pageUrl: window.location.href,
                environment: environment.production ? 'production' : 'development'
            };
            
            console.log('📤 Skickar error-log till backend:', errorLog);
            
            // Skicka till backend - använd apiUrl från environment
            this.http.post(`${environment.apiUrl}/api/logs/error`, errorLog)
                .subscribe({
                    next: () => {
                        if (!environment.production) {
                            console.log('Error logged to backend successfully');
                        }
                    },
                    error: (logError) => {
                        console.error('Failed to log error to backend:', logError);
                        console.error('Original error:', error);
                    }
                });
        } catch (e) {
            console.error('Error in sendErrorToBackend:', e);
            console.error('Original error:', error);
        }
    }

    /**
     * Skapar ett strukturerat felmeddelande baserat på felet
     */
    private createErrorMessage(error: any): ErrorMessage {
        // Standardvärden
        const timestamp = new Date();
        let type = ErrorType.UNKNOWN;
        let userMessage = 'Ett oväntat fel uppstod. Försök igen senare.';
        let showGlobally = true;
        let statusCode: number | undefined;
        let action: 'retry' | 'login' | 'contact-support' | 'none' = 'none';

         // LÄGG TILL DENNA DEBUG-RAD
            console.log('Error object i createErrorMessage:', error);
        
        // Om det är ett HTTP-fel
        if (error.status !== undefined) {
            statusCode = error.status;
            console.log('Status code:', error.status);  // Debug-rad
            
            switch (true) {
                case error.status === 0:
                    console.log('Network error detected!');  // Debug-rad
                    type = ErrorType.NETWORK;
                    userMessage = 'Ingen anslutning till servern. Kontrollera din internetuppkoppling.';
                    action = 'retry';
                    break;
                    
                case error.status === 401:
                    type = ErrorType.AUTHENTICATION;
                    userMessage = 'Du är inte inloggad. Vänligen logga in för att fortsätta.';
                    action = 'login';
                    showGlobally = false;
                    
                    // Spara nuvarande URL för att kunna återvända efter inloggning
                    const returnUrl = this.router.url;
                    this.router.navigate(['/login'], { queryParams: { returnUrl } });
                    break;
                    
                case error.status === 403:
                    type = ErrorType.AUTHORIZATION;
                    userMessage = 'Du har inte behörighet att utföra denna åtgärd.';
                    action = 'none';
                    break;
                    
                case error.status === 404:
                    type = ErrorType.NOT_FOUND;
                    userMessage = 'Det du söker kunde inte hittas.';
                    action = 'none';
                    break;
                    
                case error.status === 422:
                    type = ErrorType.VALIDATION;
                    userMessage = this.extractValidationMessage(error);
                    showGlobally = false;
                    action = 'none';
                    break;
                    
                case error.status >= 400 && error.status < 500:
                    type = ErrorType.CLIENT;
                    userMessage = error.error?.message || 'Ett fel uppstod i din förfrågan.';
                    action = 'none';
                    break;
                    
                case error.status >= 500:
                    type = ErrorType.SERVER;
                    userMessage = 'Ett serverfel uppstod. Försök igen om en stund.';
                    action = 'retry';
                    break;
            }
        } else if (error instanceof Error) {
            // Om det är ett JavaScript/TypeScript-fel
            userMessage = 'Ett programfel uppstod. Vänligen ladda om sidan.';
            action = 'retry';
        } else if (typeof error === 'string') {
            // Om det är en sträng
            userMessage = error;
        }
        
        // Returnera strukturerat felmeddelande
        return {
            userMessage,
            technicalMessage: error.message || error.toString(),
            type,
            showGlobally,
            statusCode,
            timestamp,
            action
        };
    }

    /**
     * Extraherar valideringsmeddelanden från backend-svar
     */
    private extractValidationMessage(error: any): string {
        // Försök hämta första valideringsfelet från backend
        if (error.error?.errors) {
            const errors = error.error.errors;
            // Om det är ett objekt med fältfel
            if (typeof errors === 'object') {
                const firstError = Object.values(errors)[0];
                return Array.isArray(firstError) ? firstError[0] : String(firstError);
            }
            // Om det är en array
            if (Array.isArray(errors)) {
                return errors[0]?.message || errors[0] || 'Valideringsfel uppstod';
            }
        }
        
        return error.error?.message || 'Kontrollera dina uppgifter och försök igen.';
    }

    /**
     * Hjälpmetod för att hämta nuvarande användares ID
     */
    private getCurrentUserId(): string | null {
        if (this.authService) {
            try {
                const currentUser = this.authService.currentUser();
                return currentUser?.id?.toString() || null;
            } catch (e) {
                console.error('Kunde inte hämta användar-ID:', e);
                return null;
            }
        }
        return null;
    }
}