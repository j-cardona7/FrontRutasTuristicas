class Ruta {
    constructor(json) {
        this.id = json ? json.id || 0 : 0;
        this.nombre = json ? json.nombre : "";
        this.ciudad = json ? new Ciudad(json.ciudad) : null;
        this.tipo = json ? new Tipo(json.tipo) : null;
        this.descripcion = json ? json.descripcion : "";
    }
}
