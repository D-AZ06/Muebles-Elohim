using System.Text;
using Microsoft.Extensions.Options;
using Muebles_Elohim.Models;
using Microsoft.AspNetCore.Components;

namespace Muebles_Elohim.Services
{
    // Arma el enlace de WhatsApp con el mensaje de cotización. No guarda nada.
    public class CotizacionServicio
    {
        private readonly ContactoOpciones _contacto;
        private readonly NavigationManager _navegacion;

        // Si el enlace pasa de este largo, algunos navegadores lo cortan
        private const int LargoMaximoUrl = 4000;

        // Palabras que no siguen la regla "termina en a = la, si no = el"
        private static readonly HashSet<string> MasculinasConA = new HashSet<string> { "sofa", "mapa", "dia" };
        private static readonly HashSet<string> FemeninasSinA = new HashSet<string> { "base", "pared", "cajonera" };

        public CotizacionServicio(IOptions<ContactoOpciones> contacto, NavigationManager navegacion)
        {
            _contacto = contacto.Value;
            _navegacion = navegacion;
        }


        public bool TieneNumeroConfigurado()
        {
            string numero;
            numero = SoloDigitos(_contacto.WhatsApp);

            if (numero.Length == 0)
            {
                return false;
            }

            return true;
        }

        public string ConstruirUrlWhatsApp(SolicitudCotizacion solicitud, IReadOnlyList<ItemCotizacion> items)
        {
            string numero = SoloDigitos(_contacto.WhatsApp);

            string texto = ConstruirTexto(solicitud, items, true);
            string url = "https://wa.me/" + numero + "?text=" + Uri.EscapeDataString(texto);

            // Con muchos productos se quitan los enlaces para que el mensaje no se corte
            if (url.Length > LargoMaximoUrl)
            {
                texto = ConstruirTexto(solicitud, items, false);
                url = "https://wa.me/" + numero + "?text=" + Uri.EscapeDataString(texto);
            }

            return url;
        }

        // Mensaje corrido, por ejemplo:
        // "Hola, soy Ana (3001234567). Me gustaría cotizar la cocina Roma con la textura Roble
        //  y el closet Aurora."
        public string ConstruirTexto(SolicitudCotizacion solicitud, IReadOnlyList<ItemCotizacion> items, bool conEnlaces)
        {
            StringBuilder texto = new StringBuilder();

            texto.Append("Hola, soy " + solicitud.Nombre.Trim() + " (" + solicitud.TelefonoLimpio + "). ");
            texto.Append("Me gustaría cotizar " + FraseProductos(items) + ".");

            if (conEnlaces)
            {
                texto.AppendLine();
                texto.AppendLine();
                texto.AppendLine("Referencias:");

                foreach (ItemCotizacion item in items)
                {
                    texto.AppendLine(EnlaceProducto(item.ProductoId));
                }
            }

            return texto.ToString().TrimEnd();
        }

        // Une todos los productos en una sola frase
        private string FraseProductos(IReadOnlyList<ItemCotizacion> items)
        {
            List<string> frases = new List<string>();
            bool hayMateriales = false;

            foreach (ItemCotizacion item in items)
            {
                frases.Add(FraseProducto(item));

                if (item.Materiales.Count > 0)
                {
                    hayMateriales = true;
                }
            }

            // Con materiales dentro de la frase se separa con ";" para que no se confunda con el "y" del material
            string separador;
            string ultimaUnion;

            if (hayMateriales)
            {
                separador = "; ";
                ultimaUnion = "; y ";
            }
            else
            {
                separador = ", ";
                ultimaUnion = " y ";
            }

            // Con solo dos productos basta un "y"
            if (frases.Count == 2)
            {
                ultimaUnion = " y ";
            }

            return UnirFrases(frases, separador, ultimaUnion);
        }

        // "la cocina Roma (x2) con la textura Roble y el color Blanco"
        private string FraseProducto(ItemCotizacion item)
        {
            string nombre = NombreProducto(item);
            string frase = ArticuloDe(nombre) + " " + nombre;

            if (item.Cantidad > 1)
            {
                frase = frase + " (x" + item.Cantidad + ")";
            }

            if (item.Materiales.Count > 0)
            {
                List<string> materiales = new List<string>();

                foreach (MaterialCotizacion mat in item.Materiales)
                {
                    string tipo = mat.TipoSingular;
                    materiales.Add(ArticuloDe(tipo) + " " + tipo + " " + mat.Nombre.Trim());
                }

                frase = frase + " con " + UnirFrases(materiales, ", ", " y ");
            }

            return frase;
        }

        // Tipo de mueble + modelo (si el nombre ya empieza con el tipo, no se repite)
        private string NombreProducto(ItemCotizacion item)
        {
            string nombre = item.Nombre.Trim();

            if (!string.IsNullOrWhiteSpace(item.Categoria) &&
                !nombre.StartsWith(item.Categoria.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                nombre = item.Categoria.Trim() + " " + nombre;
            }

            if (nombre.Length > 0)
            {
                nombre = char.ToLowerInvariant(nombre[0]) + nombre.Substring(1);
            }

            return nombre;
        }

        // Adivina "el/la/los/las" por la primera palabra. Si alguna sale mal, se agrega a las listas de arriba
        private string ArticuloDe(string texto)
        {
            string palabra = texto.Trim().ToLowerInvariant();
            int espacio = palabra.IndexOf(' ');

            if (espacio > 0)
            {
                palabra = palabra.Substring(0, espacio);
            }

            if (palabra.EndsWith("as"))
            {
                return "las";
            }

            if (palabra.EndsWith("s"))
            {
                return "los";
            }

            if (FemeninasSinA.Contains(palabra))
            {
                return "la";
            }

            if (palabra.EndsWith("a") && !MasculinasConA.Contains(palabra))
            {
                return "la";
            }

            return "el";
        }

        // ["a"] -> "a" | ["a","b"] -> "a y b" | ["a","b","c"] -> "a<sep>b<ultimaUnion>c"
        private string UnirFrases(List<string> frases, string separador, string ultimaUnion)
        {
            if (frases.Count == 0)
            {
                return string.Empty;
            }

            if (frases.Count == 1)
            {
                return frases[0];
            }

            StringBuilder resultado = new StringBuilder();

            for (int i = 0; i < frases.Count; i++)
            {
                if (i > 0 && i < frases.Count - 1)
                {
                    resultado.Append(separador);
                }
                else if (i == frases.Count - 1)
                {
                    resultado.Append(ultimaUnion);
                }

                resultado.Append(frases[i]);
            }

            return resultado.ToString();
        }

        private string EnlaceProducto(string id)
        {
            string ruta = "productos?id=" + Uri.EscapeDataString(id);

            if (!string.IsNullOrWhiteSpace(_contacto.SitioUrl))
            {
                return _contacto.SitioUrl.TrimEnd('/') + "/" + ruta;
            }

            return _navegacion.ToAbsoluteUri(ruta).ToString();
        }

        // wa.me exige solo números: sin "+", espacios ni guiones
        private string SoloDigitos(string valor)
        {
            StringBuilder resultado = new StringBuilder();

            foreach (char caracter in valor)
            {
                if (char.IsDigit(caracter))
                {
                    resultado.Append(caracter);
                }
            }

            return resultado.ToString();
        }
    }
}
