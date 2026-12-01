using System.Text;
using System.Text.RegularExpressions;

namespace Muebles_Elohim.Models
{
    // Datos que escribe el cliente antes de abrir WhatsApp (no se guardan en ningún lado)
    public class SolicitudCotizacion
    {
        private string _telefono = string.Empty;

        public string Codigo { get; } = "COT-" + Guid.NewGuid().ToString("N")[..5].ToUpperInvariant();
        public string Nombre { get; set; } = string.Empty;
        public bool AceptaDatos { get; set; }

        // Solo guarda dígitos (máximo 12 = 57 + celular de 10). Es una segunda defensa:
        // el input también filtra en el navegador
        public string Telefono
        {
            get { return _telefono; }
            set { _telefono = SoloDigitos(value); }
        }

        public string TelefonoLimpio
        {
            get { return _telefono; }
        }

        // Celular colombiano: 10 dígitos que empiezan por 3, con o sin el 57 adelante
        public bool TelefonoValido
        {
            get { return Regex.IsMatch(_telefono, @"^(57)?3\d{9}$"); }
        }

        private static string SoloDigitos(string? valor)
        {
            StringBuilder resultado = new StringBuilder();

            if (valor == null)
            {
                return string.Empty;
            }

            foreach (char caracter in valor)
            {
                if (char.IsDigit(caracter) && resultado.Length < 12)
                {
                    resultado.Append(caracter);
                }
            }

            return resultado.ToString();
        }
    }
}
