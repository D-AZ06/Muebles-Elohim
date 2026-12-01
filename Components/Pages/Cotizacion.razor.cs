using Microsoft.AspNetCore.Components;
using Muebles_Elohim.Models;
using Muebles_Elohim.Services;
using Microsoft.JSInterop;

namespace Muebles_Elohim.Components.Pages
{
    public partial class Cotizacion : IDisposable
    {
        [Inject]
        private ListaCotizacionServicio Lista { get; set; } = default!;

        [Inject]
        private CotizacionServicio Cotizaciones { get; set; } = default!;

        [Inject]
        private IJSRuntime JS { get; set; } = default!;

        private ItemCotizacion? ultimoQuitado;

        private SolicitudCotizacion _solicitud = new SolicitudCotizacion();

        [Inject]
        private CatalogoServicio Catalogo { get; set; } = default!;

        private int quitadosPorCatalogo;

        // Materiales sueltos de una versión anterior que se descartaron al cargar la lista
        private int materialesDescartados;

        [Inject]
        private ILogger<Cotizacion> Logger { get; set; } = default!;

        protected override void OnInitialized()
        {
            Lista.OnChange += Refrescar;
        }

        protected override async Task OnAfterRenderAsync(bool firstRender)
        {
            if (firstRender)
            {
                await Lista.InicializarAsync();

                materialesDescartados = Lista.TomarMaterialesDescartados();

                if (materialesDescartados > 0)
                {
                    StateHasChanged();
                }

                try
                {
                    List<CatalogoFoto> catalogo = await Catalogo.ObtenerAsync();

                    Logger.LogInformation("Cotejo: {Items} en la lista, {Catalogo} en el catálogo",
                        Lista.Items.Count, catalogo.Count);

                    quitadosPorCatalogo = await Lista.SincronizarConCatalogoAsync(catalogo);

                    Logger.LogInformation("Cotejo: {Quitados} quitados", quitadosPorCatalogo);

                    if (quitadosPorCatalogo > 0)
                    {
                        StateHasChanged();
                    }
                }
                catch (Exception ex)
                {
                    Logger.LogError(ex, "Error al cotejar la lista con el catálogo");
                }
            }
        }

        private void Refrescar()
        {
            InvokeAsync(StateHasChanged);
        }

        private async Task CambiarCantidad(ItemCotizacion item, int cantidad)
        {
            await Lista.CambiarCantidadAsync(item.ProductoId, cantidad);
        }

        private async Task Quitar(ItemCotizacion item)
        {
            // Se guarda una copia completa (con categoría y materiales) para poder deshacer
            ultimoQuitado = new ItemCotizacion
            {
                ProductoId = item.ProductoId,
                Nombre = item.Nombre,
                Imagen = item.Imagen,
                Cantidad = item.Cantidad,
                Categoria = item.Categoria,
                Materiales = new List<MaterialCotizacion>(item.Materiales)
            };
            await Lista.QuitarAsync(item.ProductoId);
        }

        private async Task QuitarMaterial(ItemCotizacion item, MaterialCotizacion material)
        {
            await Lista.QuitarMaterialAsync(item.ProductoId, material.MaterialId);
        }

        private async Task Deshacer()
        {
            if (ultimoQuitado is null) return;

            await Lista.RestaurarAsync(ultimoQuitado);
            ultimoQuitado = null;
        }

        private async Task Vaciar()
        {
            if (await JS.InvokeAsync<bool>("confirm", "¿Vaciar toda la lista?"))
            {
                ultimoQuitado = null;
                await Lista.VaciarAsync();
            }
        }

        // El botón de WhatsApp solo se activa con nombre, celular válido y autorización de datos
        private bool DatosValidos()
        {
            if (_solicitud.Nombre.Trim().Length < 2)
            {
                return false;
            }

            if (!_solicitud.AceptaDatos)
            {
                return false;
            }

            return _solicitud.TelefonoValido;
        }

        // Muestra el mensaje tal como llegará por WhatsApp (sin la lista de enlaces)
        private string VistaPrevia()
        {
            return Cotizaciones.ConstruirTexto(_solicitud, Lista.Items, false);
        }

        // "textura" -> "Textura", "material" -> "Material"
        private static string EtiquetaTipo(MaterialCotizacion material)
        {
            string tipo = material.TipoSingular;

            if (tipo.Length == 0)
            {
                return "Material";
            }

            return char.ToUpperInvariant(tipo[0]) + tipo.Substring(1);
        }

        private string ObtenerUrlWhatsApp()
        {
            return Cotizaciones.ConstruirUrlWhatsApp(_solicitud, Lista.Items);
        }

        public void Dispose()
        {
            Lista.OnChange -= Refrescar;
        }

        private static string EnlaceDe(ItemCotizacion item)
        {
            return "/productos?id=" + item.ProductoId;
        }

        private static string TipoDe(ItemCotizacion item)
        {
            if (!string.IsNullOrWhiteSpace(item.Categoria))
            {
                return item.Categoria;
            }

            return "Producto";
        }
    }
}