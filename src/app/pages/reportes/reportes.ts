import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule, NgFor, NgIf } from '@angular/common';
import { Auth } from '../../services/auth';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Traducciones, Traduccion } from '../../services/traducciones';
import { enviroment } from '../../../enviroment/enviroment';
import { MatInputModule } from "@angular/material/input";
import { MatOptionModule, MatOptionSelectionChange } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { IdiomaService } from '../../services/IdiomaService';

declare var bootstrap: any;

interface ReporteTimesheet {
  atr_usuario: string;
  atr_nombreCompleto: string,
  atr_cliente: string;
  atr_proyecto?: string;
  atr_area?: string;
  atr_fecha: string;
  atr_horas: number;
  atr_gastos: number;
  atr_descripcion: string;
  atr_tipo: string;
  atr_ceco: string;
  atr_porcentaje: string;
  atr_totalPendientes: string;
}

interface PendienteDetalle {
  area: string;
  proyecto: string;
  oficina: string;
  nombreCompletoUsuario: string;
  usernameUsuario: string;
  periodo: string;
  periodoDescripcion : string;
  fechaReporte: string;   // yyyy-MM-dd HH:mm:ss
  horas: number;
  gastos: number;
  descripcion: string;
  nivelAprobacion: number | null;
  idTimesheet: string;
  consecutivo: number | null;
}

@Component({
  selector: 'app-reportes',
  templateUrl: './reportes.html',
  styleUrls: ['./reportes.css'],
  standalone: true,
  imports: [
    FormsModule, NgFor, NgIf, MatInputModule, MatOptionModule, CommonModule,
    FormsModule, MatFormFieldModule, MatSelectModule, MatOptionModule, MatIconModule
  ],
})
export class Reportes implements OnInit {
  constructor(
    private router: Router,
    public auth: Auth,
    private http: HttpClient,
    private idiomaService: IdiomaService,
     private route: ActivatedRoute
  ) { }

  oficinaNombre = '';
  empleadoNombre = '';
  puestoNombre = '';
  areaNombre = '';
  periodoActual = '-';
  fechaIni = '';
  fechaFin = '';
  usuario: any = null; // objeto completo del auth
  tipoReporte: 'cliente' | 'fecha' | 'consultor' | 'aprobador' | undefined;
  listaReportes: ReporteTimesheet[] = [];
  listaUsuarios: any = [];
  ultimaConexion: string | null = null;
  listaProyectos: any[] = [];
  proyectoaAFiltrar: any[] = [];
  usuariosAFiltrar: any;
  usuariosFiltroTexto = '';
  listaClientes: any;
  listaPeriodos: any;
  clientesAFiltrar: any[] = [];
  periodosAFiltrar: any;

  // Datos del modal de detalle
  detalleAprobador: PendienteDetalle[] = [];
  detalleCargando = false;
  detalleTitulo = '';
  @ViewChild('modalDetalleAprobadorRef') modalDetalleAprobadorRef!: ElementRef;

  // Traducciones dinámicas
  textos: { [key: string]: string } = {};
  idiomaActual: string = 'LG000001';

  // Para mostrar código de idioma y bandera
  mapIdiomasDisplay: { [key: string]: { codigo: string; bandera: string } } = {
    'LG000001': { codigo: 'ES', bandera: 'cr' },
    'LG000002': { codigo: 'EN', bandera: 'us' },
    'LG000003': { codigo: 'PT', bandera: 'br' }
  };

  @ViewChild('usuarioSearchInput') usuarioSearchInput!: ElementRef<HTMLInputElement>;

  ngOnInit(): void {
    this.usuario = this.auth.obtenerUsuario();
    if (!this.usuario) {
      this.router.navigate(['/login']);
      return;
    }
    this.obtenerPeriodoActual();
    
    this.idiomaService.textos$.subscribe(textos => {
      this.textos = textos;
    });

    this.empleadoNombre = `${this.usuario.atr_nombre} ${this.usuario.atr_apellido}`;
    this.oficinaNombre = this.usuario.oficina_descripcion ?? 'No asignada';
    this.puestoNombre = this.usuario.puesto_descripcion ?? 'No asignado';
    this.areaNombre = this.usuario.area_descripcion ?? 'No asignada';
    this.ultimaConexion = this.auth.obtenerUltimaConexion();
    const dataTipo = this.route.snapshot.data?.['tipo'] as ('cliente' | 'fecha' | 'consultor' | 'aprobador' | undefined);
    if (dataTipo) {
      this.tipoReporte = dataTipo;
      this.buscarProyectos();
      this.buscarUsuarios();
      this.buscarClientes();
      //this.buscarPeriodos();
      this.cargarReporte();
    }
  }



  obtenerPeriodoActual() {
    this.http.post<any>(enviroment.apiBase + '/periodo/actual', {}).subscribe({
      next: (p) => {
        this.periodoActual = p.atr_descripcion || 'No disponible';
        this.fechaIni = p.fechaIni;
        this.fechaFin = p.fechaFin
      },
      error: () => this.periodoActual = 'No disponible'
    });
  }

  // payload común que viaja a backend tanto para pintar en pantalla como para exportar
  private construirPayloadFiltros() {
  const normalizar = (val: any[]) => (Array.isArray(val) && val.length === 0 ? null : val);

  return {
    usuario: this.usuario?.atr_usuario,
    fechaIni: this.fechaIni,
    fechaFin: this.fechaFin,
    proyectos: normalizar(this.proyectoaAFiltrar),
    usuarios: normalizar(this.usuariosAFiltrar),
    clientes: normalizar(this.clientesAFiltrar),
    // periodosAFiltrar queda fuera por ahora
  };
}


  cargarReporte() {
    if (!this.tipoReporte) return;
    const url = enviroment.apiBase + `/reporte/${this.tipoReporte}`;

    // casos simples cliente/fecha siguen funcionando porque backend
    // solo mira 'usuario', pero está bien mandarle todo
    this.http.post<ReporteTimesheet[]>(url, this.construirPayloadFiltros()).subscribe({
      next: (res) => {
        this.listaReportes = res;
      },
      error: (err) => {
        console.error("Error al cargar reporte:", err);
      }
    });
  }

  aplicarFiltros() {
    this.cargarReporte();
  }

  descargar(tipoArchivo: 'excel' | 'pdf') {
    if (!this.usuario || !this.usuario.atr_usuario || !this.tipoReporte) return;

    const url = enviroment.apiBase + `/reporte/${this.tipoReporte}/exportar`;

    // mismo body que usamos para pintar, + el tipo
    const bodyReq: any = {
      ...this.construirPayloadFiltros(),
      tipo: tipoArchivo
    };

    this.http.post(url, bodyReq, {
      responseType: 'blob',
      observe: 'response'
    }).subscribe({
      next: (resp) => {
        const contentDisp = resp.headers.get('Content-Disposition') || resp.headers.get('content-disposition');
        let fileName = '';
        if (contentDisp) {
          const match = contentDisp.match(/filename="?([^"]+)"?/i);
          if (match && match[1]) {
            fileName = match[1];
          }
        }
        if (!fileName) {
          fileName = `reporte_${this.tipoReporte}_${tipoArchivo}.${(tipoArchivo === 'excel' ? 'xlsx' : 'pdf')}`;
        }

        const blob = new Blob([resp.body as BlobPart], {
          type: tipoArchivo === 'excel'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'application/pdf'
        });

        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.download = fileName;
        link.click();

        setTimeout(() => {
          window.URL.revokeObjectURL(link.href);
        }, 1000);
      },
      error: (err) => {
        console.error("Error al descargar archivo:", err);
      }
    });
  }

  abrirDetalle(registro: ReporteTimesheet) {
    const payload: any = {
      usuario: registro.atr_usuario,
      fechaIni: this.fechaIni || "",
      fechaFin: this.fechaFin || ""
    };

    if (registro.atr_proyecto) {
      payload.proyectos = [registro.atr_proyecto];
    }

    this.detalleCargando = true;
    this.detalleTitulo = `${registro.atr_nombreCompleto || registro.atr_usuario} - ${registro.atr_proyecto || ''}`.trim();

    this.http.post<PendienteDetalle[]>(enviroment.apiBase + '/reporte/aprobador/detalle', payload).subscribe({
      next: (detalle) => {
        this.detalleAprobador = detalle || [];
        this.detalleCargando = false;
        this.abrirModal('modalDetalleAprobador');
      },
      error: (err) => {
        console.error('No se pudo obtener el detalle', err);
        this.detalleAprobador = [];
        this.detalleCargando = false;
        this.abrirModal('modalDetalleAprobador');
      }
    });
  }

  private abrirModal(id: string) {
    const modalEl = document.getElementById(id);
    if (!modalEl) return;
    const modal = new bootstrap.Modal(modalEl, { backdrop: 'static' });
    modal.show();
  }

  // ====== Filtros de combos existentes ======
  buscarProyectos() {
    this.http.post<{ atr_IdCliente: string; atr_Descripcion: string }[]>(enviroment.apiBase + '/obtener/proyectos', {
    }).subscribe({
      next: (data) => {
        this.listaProyectos = data?.length ? data : [];
      },
      error: (err) => {
        console.error('Error al cargar proyectos:', err);
      }
    });
  }

  buscarUsuarios() {
    this.http.post<{ atr_IdCliente: string; atr_Descripcion: string }[]>(enviroment.apiBase + '/obtener/usuarios', {
    }).subscribe({
      next: (data) => {
        this.listaUsuarios = data?.length ? data : [];
      },
      error: (err) => {
        console.error('Error al cargar usuarios:', err);
      }
    });
  }

  buscarClientes() {
    this.http.post<any[]>(enviroment.apiBase + '/clientes/obtener', {}).subscribe({
      next: (data) => {
        this.listaClientes = data || [];
      },
      error: (err) => {
        console.error('Error al cargar clientes:', err);
      }
    });
  }

  buscarPeriodos() {
    this.http.post<any[]>(enviroment.apiBase + '/obtener/periodos', {}).subscribe({
      next: (data) => {
        this.listaPeriodos = data || [];
      },
      error: (err) => {
        console.error('Error al cargar periodos:', err);
      }
    });
  }

  get usuariosFiltrados() {
    const t = (this.usuariosFiltroTexto || '').toLowerCase().trim();
    if (!t) return this.listaUsuarios;
    return this.listaUsuarios.filter((u: { name: any; }) =>
      (u.name || '').toLowerCase().includes(t)
    );
  }

  onUsuariosPanel(opened: boolean) {
    if (opened) {
      setTimeout(() => this.usuarioSearchInput?.nativeElement?.focus(), 0);
    }
  }

  refocusSearch(_ev?: MatOptionSelectionChange) {
    setTimeout(() => this.usuarioSearchInput?.nativeElement?.focus(), 0);
  }

  onProyectoSeleccionado() {
    this.aplicarFiltros();
  }

  onUsuarioSeleccionado() {
    this.aplicarFiltros();
    this.refocusSearch();
  }

  onClienteSeleccionado() {
    if (this.clientesAFiltrar?.includes('OFICINAS')) {
      this.listaReportes = this.listaReportes.filter(
        (r) => !r.atr_cliente || r.atr_cliente.trim() === ''
      );
    } else {
      this.aplicarFiltros();
    }
  }

  onPeriodoSeleccionado() {
    this.aplicarFiltros();
  }

  cerrarSesion() {
    const modalElement = document.getElementById('modalCerrarSesion');
    const modalInstance = bootstrap.Modal.getInstance(modalElement);
    if (modalInstance) {
      modalInstance.hide();
    }
    const backdrop = document.querySelector('.modal-backdrop');
    if (backdrop) {
      backdrop.remove();
    }
    const token = this.auth.obtenerToken();
    if (token) {
      this.http.post(enviroment.apiBase + '/usuario/logout', {}, {
        headers: new HttpHeaders({ Authorization: `Bearer ${token}` })
      }).subscribe({
        next: () => console.log("Logout registrado en backend"),
        error: (err) => console.error("Error registrando logout", err),
        complete: () => {
          this.auth.logout();
           this.router.navigate(['/login']);
        }
      });
    } else {
      this.auth.logout();
       this.router.navigate(['/login']);
    }
  }
}
