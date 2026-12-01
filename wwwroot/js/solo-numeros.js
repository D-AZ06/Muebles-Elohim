// Deja escribir solo dígitos en los inputs con data-solo-numeros (también al pegar).
// Va en fase de captura para correr antes que el @bind de Blazor.
document.addEventListener("input", function (e) {
    var el = e.target;

    if (el && el.dataset && el.dataset.soloNumeros !== undefined) {
        var max = parseInt(el.dataset.max || "10", 10);
        var limpio = el.value.replace(/\D/g, "").slice(0, max);

        if (el.value !== limpio) {
            el.value = limpio;
        }
    }
}, true);
