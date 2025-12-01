import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Traducciones, Traduccion } from './traducciones';

@Injectable({
  providedIn: 'root'
})
export class IdiomaService {

  private idiomaActualSubject = new BehaviorSubject<string>('LG000001');
  idiomaActual$ = this.idiomaActualSubject.asObservable();

  private textosSubject = new BehaviorSubject<{[key:string]: string}>({});
  textos$ = this.textosSubject.asObservable();

  constructor(private traducciones: Traducciones) {}

  // ✅ Método global para cambiar idioma y sección
  cambiarIdioma(idIdioma: string, seccion: string) {
    this.idiomaActualSubject.next(idIdioma);

    this.traducciones.obtenerTraducciones(idIdioma, seccion).subscribe({
      next: (lista: Traduccion[]) => {
        const map: {[key:string]: string} = {};
        lista.forEach(t => {
          map[t.atr_IdEtiqueta] = t.atr_Texto;
        });

        this.textosSubject.next(map);
      },
      error: () => {
        console.error('Error cargando traducciones globales');
      }
    });
  }

  getIdiomaActual(): string {
    return this.idiomaActualSubject.value;
  }
}
