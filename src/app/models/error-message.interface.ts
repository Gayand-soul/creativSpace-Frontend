
import { ErrorType } from "../enums/error-type.enum";

export interface ErrorMessage {


    // Användarvänligt meddelande som visas för användaren
    userMessage: string;

    //Tekniskt meddelande för debugging (valfritt)
    technicalMessage?: string;

    // Typ av fel från vår enum
    type: ErrorType;

    // Om felet ska visas globalt (toast/banner) eller hanteras lokalt i komponent
    showGlobally: boolean;
    
    // Statuskod om det är ett HTTP-fel (valfritt)
    statusCode?: number;
    
    // Tidstämpel för när felet uppstod
    timestamp: Date;

    // Åtgärd som användaren kan vidta
    action?: 'retry' | 'login' | 'contact-support' | 'none';
}