import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Auth } from '../../services/auth';
import { enviroment } from '../../../enviroment/enviroment';
import { HttpClient } from '@angular/common/http';
import { NgbDateStruct } from '@ng-bootstrap/ng-bootstrap';
import { IdiomaService } from '../../services/IdiomaService';

export interface Traduccion {
  atr_IdIdioma: string;
  atr_IdEtiqueta: string;
  atr_Seccion: string;
  atr_Texto: string;
}

@Component({
  selector: 'ts-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})

export class SidebarComponent implements OnInit {

  auth = inject(Auth);
  http = inject(HttpClient);
  idiomaService = inject(IdiomaService);

  oficinaNombre = '';
  empleadoNombre = '';
  puestoNombre = '';
  areaNombre = '';
  periodoActual = '';

  // Fechas
  fechaDesdeRango?: NgbDateStruct;
  fechaHastaRango?: NgbDateStruct;
  flagFechaRango: boolean = false;   // Flag que activa rango
  fechaReporteUsuario?: NgbDateStruct;
  minDateUI?: NgbDateStruct;

  // Traducciones dinámicas
  textos: { [key: string]: string } = {};
  idiomaActual: string = 'LG000001';

  // Para mostrar código de idioma y bandera
  mapIdiomasDisplay: { [key: string]: { codigo: string; bandera: string } } = {
    'LG000001': { codigo: 'ES', bandera: 'cr' },
    'LG000002': { codigo: 'EN', bandera: 'us' },
    'LG000003': { codigo: 'PT', bandera: 'br' }
  };

  ngOnInit(): void {
    const usuario = this.auth.obtenerUsuario();

    if (usuario) {
      this.oficinaNombre = usuario.oficina_descripcion ?? '—';
      this.empleadoNombre = `${usuario.atr_nombre} ${usuario.atr_apellido}`;
      this.puestoNombre = usuario.puesto_descripcion ?? '—';
      this.areaNombre = usuario.area_descripcion ?? '—';
    }

    // this.cargarTraducciones();
    this.obtenerPeriodoActual();
    
    this.idiomaService.textos$.subscribe(textos => {
      this.textos = textos;
    });
  }

  obtenerPeriodoActual() {
    this.http.post<any>(enviroment.apiBase + '/periodo/actual', {})
      .subscribe({
        next: (periodoObj) => {
          this.periodoActual = periodoObj?.atr_descripcion || 'No disponible';
        },
        error: () => {
          this.periodoActual = 'No disponible';
        }
      });
  }

}