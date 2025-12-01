import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Auth } from '../../services/auth';
import { IdiomaService } from '../../services/IdiomaService';

@Component({
  selector: 'ts-topbar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './topbar.component.html',
  styleUrls: ['./topbar.component.css']
})
export class TopbarComponent implements OnInit {

  private auth = inject(Auth);
  private idiomaService = inject(IdiomaService);

  idiomaActual = 'LG000001';
  textos: any = {};

  mapIdiomasDisplay: { [key: string]: { codigo: string; bandera: string } } = {
    'LG000001': { codigo: 'ES', bandera: 'cr' },
    'LG000002': { codigo: 'EN', bandera: 'us' },
    'LG000003': { codigo: 'PT', bandera: 'br' }
  };

  ngOnInit(): void {
    // ✅ escucha traducciones globales
    this.idiomaService.textos$.subscribe(t => {
      this.textos = t;
    });

  }

  cambiarIdioma(codigo: string) {
    const map: any = {
      ES: 'LG000001',
      EN: 'LG000002',
      PT: 'LG000003'
    };

    const nuevoIdioma = map[codigo] || 'LG000001';
    this.idiomaActual = nuevoIdioma;

    // ✅ Dispara el cambio global
    this.idiomaService.cambiarIdioma(nuevoIdioma, '');
  }

  get usuario() {
    return this.auth.obtenerUsuario();
  }

  cerrarSesion() {
    this.auth.logout();
  }
}
