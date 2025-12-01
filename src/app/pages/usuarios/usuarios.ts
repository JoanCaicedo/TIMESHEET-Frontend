import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgFor, NgIf } from '@angular/common';
import { Auth } from '../../services/auth';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Traduccion } from '../../services/traducciones';
 import { enviroment } from '../../../enviroment/enviroment';
import { NgbDateStruct } from '@ng-bootstrap/ng-bootstrap';
import { NgbDatepickerModule } from '@ng-bootstrap/ng-bootstrap';
import { NgbDatepickerConfig } from '@ng-bootstrap/ng-bootstrap';
import { CommonModule } from '@angular/common';
import { IdiomaService } from '../../services/IdiomaService';

declare var bootstrap: any;

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [
    FormsModule,
    NgIf,
    NgFor,
    NgbDatepickerModule,
    CommonModule,
  ],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css'
})
export class Usuarios implements OnInit {

  constructor(
    private router: Router,
    public auth: Auth,
    private http: HttpClient,
    private idiomaService: IdiomaService,
    private datepickerConfig: NgbDatepickerConfig
  ) { }

  oficinaNombre = '';
  empleadoNombre = '';
  puestoNombre = '';
  areaNombre = '';
  periodoActual = '-';
  dia: string = '';
  fechaDesde!: NgbDateStruct;
  fechaHasta!: NgbDateStruct;
  modeloFecha: NgbDateStruct | null = null;
  ultimaConexion: string | null = null;

  listaUsuarios: any[] = [];
  listaOficinas: any[] = [];
  listaAreas: any[] = [];
  listaPuestos: any[] = [];

  usuarioSeleccionado: any = null;
  formUsuario: any = {};
  esEdicion: boolean = false;

  mensajeExito: string = '';
  errorMensaje: string = '';

  modalUsuario: any;
  modalEliminar: any;

  // Para la paginación
  filtroUsername: string = '';
  paginaActual: number = 1;
  registrosPorPagina: number = 15;

  rolesUsuario: any[] = [];
  todosRoles: any[] = [];
  rolesSeleccionados: Set<string> = new Set();

  // Modal puestos
  filtroPuesto: string = '';
  listaPuestosFiltrada: any[] = [];
  puestoSeleccionadoId: string | null = null;
  modalPuesto: any;
  puestoId: string | null = null;
  mensajePuestoError: string = '';
  paginaPuestos: number = 1;
  puestosPorPagina: number = 6;


  textos: { [key: string]: string } = {};
  idiomaActual = 'LG000001';

  mapIdiomasDisplay: { [key: string]: { codigo: string; bandera: string } } = {
    'LG000001': { codigo: 'ES', bandera: 'cr' },
    'LG000002': { codigo: 'EN', bandera: 'us' },
    'LG000003': { codigo: 'PT', bandera: 'br' }
  };

  ngOnInit(): void {
    const usuario = this.auth.obtenerUsuario();
    if (!usuario) { this.router.navigate(['/login']); return; }

    this.idiomaService.textos$.subscribe(textos => {
      this.textos = textos;
    });

    this.empleadoNombre = `${usuario.atr_nombre} ${usuario.atr_apellido}`;
    this.oficinaNombre = usuario.oficina_descripcion ?? 'No asignada';
    this.puestoNombre = usuario.puesto_descripcion ?? 'No asignado';
    this.areaNombre = usuario.area_descripcion ?? 'No asignada';
    this.ultimaConexion = this.auth.obtenerUltimaConexion();

    this.obtenerPeriodoActual();
    this.cargarUsuarios();
    this.cargarCombos();
  }

  obtenerPeriodoActual() {
    this.http.post<any>(enviroment.apiBase + '/periodo/actual', {}).subscribe({
      next: (periodoObj) => {
        this.periodoActual = periodoObj.atr_descripcion || 'No disponible';

        this.fechaDesde = this.convertirAFechaStruct(periodoObj.atr_desde);
        this.fechaHasta = this.convertirAFechaStruct(periodoObj.atr_hasta);

        // Limitar calendario al mes del período
        this.datepickerConfig.minDate = this.fechaDesde;
        this.datepickerConfig.maxDate = this.fechaHasta;
        this.datepickerConfig.markDisabled = this.deshabilitarFinesSemana;  // <-- bloquea fines de semana
      },
      error: () => this.periodoActual = 'No disponible'
    });
  }

  onDateSelect(date: NgbDateStruct) {
    this.modeloFecha = date;
    this.dia = this.convertirADiaString(date);
    this.validarFechaManual();
  }

  validarFechaManual() {
    if (!this.modeloFecha) return;

    const fecha = new Date(this.modeloFecha.year, this.modeloFecha.month - 1, this.modeloFecha.day);
    const desde = new Date(this.fechaDesde.year, this.fechaDesde.month - 1, this.fechaDesde.day);
    const hasta = new Date(this.fechaHasta.year, this.fechaHasta.month - 1, this.fechaHasta.day);
    const hoy = new Date();

    if (fecha < desde || fecha > hasta || fecha > hoy) {
      this.errorMensaje = "La fecha seleccionada no está permitida.";
      this.modeloFecha = null;
    } else {
      this.dia = this.convertirADiaString(this.modeloFecha);
    }
  }

  private convertirAFechaStruct(fechaStr: string): NgbDateStruct {
    const [year, month, day] = fechaStr.split('-').map(Number);
    return { year, month, day };
  }

  private convertirADiaString(fecha: NgbDateStruct): string {
    const dia = fecha.day.toString().padStart(2, '0');
    const mes = fecha.month.toString().padStart(2, '0');
    return `${fecha.year}-${mes}-${dia}`;
  }

  deshabilitarFinesSemana = (date: NgbDateStruct): boolean => {
    const jsDate = new Date(date.year, date.month - 1, date.day);
    const diaSemana = jsDate.getDay(); // 0 = Domingo, 6 = Sábado
    return diaSemana === 0 || diaSemana === 6;
  };

  cargarUsuarios() {
    const token = this.auth.obtenerToken();
    console.log('Token para cargar usuarios:', token);
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    });

    this.http.post<any>(enviroment.apiBase + '/usuario/listar', {}, { headers })
      .subscribe({
        next: (data) => {
          // Normaliza enabled a boolean
          this.listaUsuarios = data.map((u: any) => ({
            ...u,
            enabled: u.enabled === true || u.enabled === 'true'
          }));
        },
        error: (err) => {
          console.error('Error al cargar usuarios:', err);
          this.listaUsuarios = [];
        }
      });
  }

  cargarCombos() {
    // Oficinas
    this.http.post(enviroment.apiBase + '/oficinas', {}).subscribe((data: any) => {
      this.listaOficinas = data.map((o: any) => ({
        id: o.fd_id_oficina,
        nombre: o.fd_descripcion
      }));
    });

    // Áreas
    this.http.post(enviroment.apiBase + '/areas', {}).subscribe((data: any) => {
      console.log('Áreas desde API:', data);
      this.listaAreas = data.map((a: any) => ({
        id: a.atr_IdArea,
        nombre: a.atr_Descripcion
      }));
    });

    // Puestos
    // this.http.post(enviroment.apiBase + '/puestos', {}).subscribe((data: any) => {
    //   this.listaPuestos = data.map((p: any) => ({
    //     id: p.atr_IdPuesto,
    //     nombre: p.atr_Descripcion
    //   }));
    // });
  }

  abrirModalRegistro() {
  // Estado inicial del formulario para registro
  this.formUsuario = {
    enabled: true,
    // estos los va a diligenciar el usuario:
    username: '',
    name: '',
    last_name: '',
    email: '',
    cellphone: '',
    oficina: null,
    area: null,
    puesto: null,
    fecha_reporte: null
  };

  this.esEdicion = false;

  // limpiamos info visual del puesto
  this.puestoSeleccionadoId = null;
  this.puestoId = null;
  this.puestoNombre = '';
  this.mensajePuestoError = '';

  // 1. Traer los puestos ANTES de abrir el modal
  this.http.post<{ atr_IdPuesto: string; atr_Descripcion: string }[]>(
    enviroment.apiBase + '/puestos',
    {}
  ).subscribe({
    next: (data) => {
      // guardamos catálogo de puestos
      this.listaPuestos = data || [];
      this.listaPuestosFiltrada = [...this.listaPuestos];

      // no seteamos puesto en el form todavía, queda null hasta que elija
      this.formUsuario.puesto = null;

      // 2. abrir modal cuando ya tenemos la data
      this.mostrarModalUsuario();
    },
    error: (err) => {
      console.error('Error cargando puestos:', err);

      // fallback: mostramos modal igual,
      // pero el modal de selección de puesto no tendrá opciones
      this.listaPuestos = [];
      this.listaPuestosFiltrada = [];
      this.formUsuario.puesto = null;
      this.mensajePuestoError = 'Error al cargar puestos';

      this.mostrarModalUsuario();
    }
  });
}


  abrirModalEditar(user: any) {

  // 1. Clonamos el usuario base y hacemos las normalizaciones rápidas
  this.formUsuario = { ...user };
  this.esEdicion = true;

  // normalizar enabled
  this.formUsuario.enabled = (user.enabled === true || user.enabled === 'true');

  // password vacío
  this.formUsuario.password = '';

  // mapear área
  const area = this.listaAreas.find(a => a.nombre === user.area);
  if (area) {
    this.formUsuario.area = area.id;
  }

  // mapear oficina
  const oficina = this.listaOficinas.find(o => o.nombre === user.oficina);
  if (oficina) {
    this.formUsuario.oficina = oficina.id;
  }

  // mapear fecha_reporte (string -> NgbDateStruct)
  if (user.fecha_reporte) {
    this.formUsuario.fecha_reporte = this.convertirAFechaStruct(user.fecha_reporte);
  } else {
    this.formUsuario.fecha_reporte = null;
  }

  // 2. Traemos los puestos ANTES de abrir el modal
  this.http.post<{ atr_IdPuesto: string; atr_Descripcion: string }[]>(
    enviroment.apiBase + '/puestos',
    {}
  ).subscribe({
    next: (data) => {
      // guardar catálogo de puestos
      this.listaPuestos = data;
      this.listaPuestosFiltrada = [...this.listaPuestos];

      // 3. Buscar el puesto del usuario en la lista recién cargada
      const puesto = this.listaPuestos.find(
        p => p.atr_Descripcion === user.puesto
      );

      if (puesto) {
        this.puestoId = String(puesto.atr_IdPuesto);
        this.puestoNombre = puesto.atr_Descripcion;
        this.puestoSeleccionadoId = String(puesto.atr_IdPuesto);

        // MUY IMPORTANTE:
        // esto es lo que vas a mandar al backend al guardar
        this.formUsuario.puesto = String(puesto.atr_IdPuesto);
      } else {
        // si no lo encontró (por ej. user.puesto = null)
        this.puestoId = null;
        this.puestoNombre = '';
        this.puestoSeleccionadoId = null;
        this.formUsuario.puesto = null;
      }

      // 4. Solo ahora abrimos el modal
      this.mostrarModalUsuario();
    },
    error: (err) => {
      // si falló cargar puestos igual abrimos el modal
      this.mensajePuestoError = 'Error al cargar puestos: ' + err;
      this.listaPuestos = [];
      this.listaPuestosFiltrada = [];

      // en este caso mostramos lo que venía del backend en texto plano
      this.puestoNombre = user.puesto || '';
      this.puestoId = null;
      this.puestoSeleccionadoId = null;
      this.formUsuario.puesto = null;

      this.mostrarModalUsuario();
    }
  });
}


  mostrarModalUsuario() {
    if (!this.modalUsuario) {
      const modalElement = document.getElementById('modalUsuario');
      if (modalElement) this.modalUsuario = new bootstrap.Modal(modalElement);
    }
    this.modalUsuario.show();
  }

  abrirModalEliminar(user: any) {
    this.usuarioSeleccionado = user;
    if (!this.modalEliminar) {
      const modalElement = document.getElementById('modalEliminarUsuario');
      if (modalElement) this.modalEliminar = new bootstrap.Modal(modalElement);
    }
    this.modalEliminar.show();
  }

  guardarUsuario() {
    if (!this.formUsuario.name || !this.formUsuario.last_name || !this.formUsuario.email) {
      this.errorMensaje = 'Debe completar nombre, apellido y correo electrónico.';
      setTimeout(() => this.errorMensaje = '', 3000);
      return;
    }

    // Validar nombre de usuario (solo en registro)
    if (!this.esEdicion && !this.formUsuario.username) {
      this.errorMensaje = 'Debe ingresar un nombre de usuario.';
      setTimeout(() => this.errorMensaje = '', 3000);
      return;
    }

    // Validar oficina, área y puesto (solo en registro)
    if (
      !this.esEdicion &&
      (!this.formUsuario.oficina || !this.formUsuario.area || !this.formUsuario.puesto)
    ) {
      this.errorMensaje = 'Debe seleccionar oficina, área y puesto.';
      setTimeout(() => this.errorMensaje = '', 3000);
      return;
    }

    // (Opcional) Validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.formUsuario.email)) {
      this.errorMensaje = 'El formato del correo electrónico no es válido.';
      setTimeout(() => this.errorMensaje = '', 3000);
      return;
    }

    const usuario = this.auth.obtenerUsuario();
    const token = this.auth.obtenerToken();

    if (!usuario || !usuario.atr_usuario) {
      alert('Usuario no válido. Inicie sesión de nuevo.');
      this.router.navigate(['/login']);
      return;
    }

    const fecha = this.formUsuario.fecha_reporte;
    const accion = this.esEdicion ? 'UPDATE' : 'INSERT';
    const payload: any = {
      ...this.formUsuario,
      accion,
      usuarioOperacion: usuario.atr_usuario,
      enabled: this.formUsuario.enabled === true,
      fecha_reporte: fecha
        ? `${fecha.year}-${String(fecha.month).padStart(2, '0')}-${String(fecha.day).padStart(2, '0')}`
        : null
    };

    // Si es edición y fecha_reporte está vacía, eliminarla del payload
    if (this.esEdicion && !fecha) {
      delete payload.fecha_reporte;
    }

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    });

    this.http.post(enviroment.apiBase + '/usuario/crud', payload, {
      headers,
      responseType: 'text'
    }).subscribe({
      next: (res) => {
        this.mensajeExito = this.esEdicion
          ? 'Usuario actualizado correctamente.'
          : 'Usuario registrado correctamente.';

        this.cargarUsuarios();

        setTimeout(() => {
          this.mensajeExito = '';
          if (this.modalUsuario) this.modalUsuario.hide();
        }, 2000);
      },
      error: (err) => {
        console.error('Error al guardar usuario:', err);
        this.errorMensaje = err.error;
        setTimeout(() => { this.errorMensaje = ''; }, 2000);
      }
    });
  }

  get listaUsuariosFiltrados(): any[] {
    const filtrados = this.listaUsuarios?.filter(u =>
      u.username !== 'system' &&
      (
        u.name.toLowerCase().includes(this.filtroUsername.toLowerCase()) ||
        u.last_name.toLowerCase().includes(this.filtroUsername.toLowerCase())
      )
    ) || [];

    const inicio = (this.paginaActual - 1) * this.registrosPorPagina;
    return filtrados.slice(inicio, inicio + this.registrosPorPagina);
  }

  get totalPaginas(): number {
    const total = this.listaUsuarios?.filter(u =>
      u.username !== 'system' &&
      u.username.toLowerCase().includes(this.filtroUsername.toLowerCase())
    ).length || 0;
    return Math.ceil(total / this.registrosPorPagina);
  }

  cambiarPagina(nuevaPagina: number) {
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
    }
  }

  eliminarUsuario() {
    if (!this.usuarioSeleccionado) {
      alert('No hay usuario seleccionado para eliminar.');
      return;
    }

    const usuario = this.auth.obtenerUsuario();
    const token = this.auth.obtenerToken();

    if (!usuario || !usuario.atr_usuario) {
      alert('Usuario no válido. Inicie sesión de nuevo.');
      this.router.navigate(['/login']);
      return;
    }

    const payload = {
      username: this.usuarioSeleccionado.username,
      accion: 'DELETE',
      usuarioOperacion: usuario.atr_usuario
    };

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    });

    this.http.post(enviroment.apiBase + '/usuario/crud', payload, {
      headers,
      responseType: 'text'
    }).subscribe({
      next: (res) => {
        this.mensajeExito = 'Usuario eliminado con éxito.';

        // Recargar lista de usuarios
        this.cargarUsuarios();

        // Cerrar modal después de 2 segundos
        setTimeout(() => {
          this.mensajeExito = '';
          if (this.modalEliminar) this.modalEliminar.hide();
        }, 2000);
      },
      error: (err) => {
        console.error('Error al eliminar usuario:', err);
        this.errorMensaje = 'Ocurrió un error al eliminar el usuario.';
        setTimeout(() => { this.errorMensaje = ''; }, 2000);
      }
    });
  }

  abrirModalRoles(usuario: any) {
    this.usuarioSeleccionado = usuario;

    const headers = new HttpHeaders({
      Authorization: `Bearer ${this.auth.obtenerToken()}`,
      'Content-Type': 'application/json'
    });

    // 1️⃣ Cargar todos los roles
    this.http.post<any[]>(`${enviroment.apiBase}/roles/obtener`, {}, { headers }).subscribe({
      next: (todos) => {
        this.todosRoles = todos;

        // 2️⃣ Cargar roles del usuario
        this.http.post<any[]>(`${enviroment.apiBase}/roles/usuario`, { usuario: usuario.username }, { headers }).subscribe({
          next: (rolesUsuario) => {
            this.rolesUsuario = rolesUsuario;

            // 3️⃣ Crear un Set con los roles que tiene el usuario
            this.rolesSeleccionados = new Set(rolesUsuario.map(r => r.atr_Rol));

            // 4️⃣ Abrir modal
            const modalEl = document.getElementById('modalRoles');
            if (modalEl) {
              const modal = new bootstrap.Modal(modalEl);
              modal.show();
            }
          },
          error: err => console.error('Error cargando roles del usuario:', err)
        });
      },
      error: err => console.error('Error cargando todos los roles:', err)
    });
  }

  // Alternar selección de rol
  toggleRol(fd_rol: string) {
    if (this.rolesSeleccionados.has(fd_rol)) this.rolesSeleccionados.delete(fd_rol);
    else this.rolesSeleccionados.add(fd_rol);
  }

  // Guardar roles seleccionados en el backend
  guardarRoles() {
    if (!this.usuarioSeleccionado) {
      alert('No hay usuario seleccionado.');
      return;
    }

    const roles = Array.from(this.rolesSeleccionados);

    const payload = {
      usuario: this.usuarioSeleccionado.username,
      roles: roles,
      usuarioCrea: this.auth.obtenerUsuario()?.atr_usuario || 'system'
    };

    const headers = new HttpHeaders({
      Authorization: `Bearer ${this.auth.obtenerToken()}`,
      'Content-Type': 'application/json'
    });

    this.http.post(`${enviroment.apiBase}/roles/asignar`, payload, { headers, responseType: 'text' })
      .subscribe({
        next: () => {
          this.mensajeExito = 'Roles actualizados con éxito.';

          // Recargar lista de usuarios
          this.cargarUsuarios();

          // Esperar 2 segundos, luego limpiar mensaje y cerrar modal
          setTimeout(() => {
            this.mensajeExito = '';
            const modalEl = document.getElementById('modalRoles');
            if (modalEl) bootstrap.Modal.getInstance(modalEl)?.hide();
          }, 2000);
        },
        error: err => {
          console.error('Error guardando roles:', err);
          alert('Ocurrió un error al actualizar los roles.');
        }
      });
  }

  get puestosPaginados(): any[] {
    const inicio = (this.paginaPuestos - 1) * this.puestosPorPagina;
    return this.listaPuestosFiltrada.slice(inicio, inicio + this.puestosPorPagina);
  }

  get totalPaginasPuestos(): number {
    return Math.ceil(this.listaPuestosFiltrada.length / this.puestosPorPagina);
  }

  cambiarPaginaPuesto(nuevaPagina: number) {
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginasPuestos) {
      this.paginaPuestos = nuevaPagina;
    }
  }

  // Llamada al backend para cargar todos los puestos cuando se abre el modal
  abrirModalPuesto() {
    this.filtroPuesto = '';
    this.puestoSeleccionadoId = null;
    this.paginaPuestos = 1;
    this.listaPuestosFiltrada = [...this.listaPuestos];
    if (!this.modalPuesto) {
            const modalEl = document.getElementById('modalPuesto');
            if (modalEl) this.modalPuesto = new bootstrap.Modal(modalEl);
          }
          this.modalPuesto.show();
  }

  // Filtrar puestos mientras escribes
  buscarPuestos(resetPagina: boolean = false) {
    const filtro = this.filtroPuesto.toLowerCase().trim();
    this.listaPuestosFiltrada = this.listaPuestos.filter(p =>
      p.atr_Descripcion.toLowerCase().includes(filtro)
    );
    if (resetPagina) this.paginaPuestos = 1;
    if (!this.listaPuestosFiltrada.length) this.puestoSeleccionadoId = null;
  }



  seleccionarPuesto() {
    if (!this.puestoSeleccionadoId) {
      this.mensajePuestoError = 'Por favor seleccione un puesto.';
      return;
    }

    const puesto = this.listaPuestosFiltrada.find(p => p.atr_IdPuesto === this.puestoSeleccionadoId);
    if (puesto) {
      this.puestoNombre = puesto.atr_Descripcion;
      this.puestoId = puesto.atr_IdPuesto;
      this.formUsuario.puesto = puesto.atr_IdPuesto;
      this.modalPuesto.hide();
    } else {
      this.mensajePuestoError = 'Por favor seleccione un puesto válido.';
    }
  }

  ngAfterViewInit() {
    const slider = document.getElementById('tableContainer');

    let isDown = false;
    let startX: number;
    let startY: number;
    let scrollLeft: number;
    let scrollTop: number;

    if (slider) {
      slider.addEventListener('mousedown', (e) => {
        isDown = true;
        slider.classList.add('dragging');
        startX = e.pageX - slider.offsetLeft;
        startY = e.pageY - slider.offsetTop;
        scrollLeft = slider.scrollLeft;
        scrollTop = slider.scrollTop;
      });

      slider.addEventListener('mouseleave', () => {
        isDown = false;
        slider.classList.remove('dragging');
      });

      slider.addEventListener('mouseup', () => {
        isDown = false;
        slider.classList.remove('dragging');
      });

      slider.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - slider.offsetLeft;
        const y = e.pageY - slider.offsetTop;
        const walkX = x - startX;
        const walkY = y - startY;
        slider.scrollLeft = scrollLeft - walkX;
        slider.scrollTop = scrollTop - walkY;
      });
    }
  }


  cerrarSesion() {
    const modalElement = document.getElementById('modalCerrarSesion');
    const modalInstance = bootstrap.Modal.getInstance(modalElement);
    if (modalInstance) modalInstance.hide();
    const backdrop = document.querySelector('.modal-backdrop');
    if (backdrop) backdrop.remove();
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
      // Si no hay token igual cerramos
      this.auth.logout();
       this.router.navigate(['/login']);
    }
  }
}