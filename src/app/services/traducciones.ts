import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { enviroment } from '../../enviroment/enviroment';

// Interfaz que representa una traducción
export interface Traduccion {
  atr_IdIdioma: string;
  atr_IdEtiqueta: string;
  atr_Seccion: string;
  atr_Texto: string;
}

@Injectable({
  providedIn: 'root'
})
export class Traducciones {
  private apiUrl = enviroment.apiBase+'/traducciones/obtener';

  constructor(private http: HttpClient) { }

  // Método para obtener traducciones por idioma y sección
  obtenerTraducciones(idIdioma: string, seccion: string): Observable<Traduccion[]> {
    return this.http.post<Traduccion[]>(this.apiUrl, {
      id_idioma: idIdioma,
      seccion: seccion
    });
  }
}