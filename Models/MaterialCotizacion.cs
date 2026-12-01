using System.Text.Json.Serialization;

namespace Muebles_Elohim.Models
{
    // Un material (textura, madera, color...) elegido PARA un producto de la cotización.
    // Nunca vive solo: siempre cuelga de un ItemCotizacion.
    public class MaterialCotizacion
    {
        public int MaterialId { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string Tipo { get; set; } = string.Empty;
        public string Foto { get; set; } = string.Empty;

        // Tipo en singular y minúscula: "Texturas" -> "textura". Vacío u "otros" -> "material"
        [JsonIgnore]
        public string TipoSingular
        {
            get
            {
                string t;
                t = (Tipo ?? string.Empty).Trim().ToLowerInvariant();

                if (t == "textura" || t == "texturas")
                {
                    return "textura";
                }
                if (t == "madera" || t == "maderas")
                {
                    return "madera";
                }
                if (t == "color" || t == "colores")
                {
                    return "color";
                }
                if (t == "" || t == "otros" || t == "otro")
                {
                    return "material";
                }

                return t;
            }
        }
    }
}
