app.controller("RutaControlador", function ($scope, $timeout, CiudadServicio, PaisServicio, TipoServicio, RutaServicio, ParadaServicio) {
    $scope.ciudades = [];
    $scope.paises = [];
    $scope.tipos = [];
    $scope.rutas = [];
    $scope.paradas = [];

    $scope.formCiudad = null;   // null = formulario oculto
    $scope.formRuta = null;     // null = formulario oculto
    $scope.formParada = null;   // null = formulario oculto

    $scope.ciudadSeleccionada = null;
    $scope.rutaSeleccionada = null;

    let miMapa = null;
    let marcadores = [];
    let lineaRuta = null;

    $scope.inicializar = () => {
        CiudadServicio.listar().then(data => {
            $scope.ciudades = data.map(ciudadJson => new Ciudad(ciudadJson));
        });
        PaisServicio.listar().then(data => {
            $scope.paises = data.map(paisJson => new Pais(paisJson));
        });
        TipoServicio.listar().then(data => {
            $scope.tipos = data.map(tipoJson => new Tipo(tipoJson));
        });
    }

    /**********  Ciudades  **********/

    $scope.nuevaCiudad = () => {
        $scope.formCiudad = {};
    }

    $scope.cancelarCiudad = () => {
        $scope.formCiudad = null;
    }

    $scope.guardarCiudad = () => {
        var ciudadGuardar = new Ciudad($scope.formCiudad);

        CiudadServicio.agregar(ciudadGuardar).then(
            () => $scope.inicializar(),
            () => alert("No se pudo guardar la ciudad (revisa que no exista ya en ese país)")
        );
        $scope.formCiudad = null;
    }

    $scope.seleccionarCiudad = (ciudad) => {
        $scope.ciudadSeleccionada = ciudad;
        $scope.formRuta = null;
        $scope.deseleccionarRuta();
        $scope.cargarRutas();
    }

    /**********  Rutas  **********/

    $scope.cargarRutas = () => {
        RutaServicio.listarPorCiudad($scope.ciudadSeleccionada.id).then(data => {
            $scope.rutas = data.map(rutaJson => new Ruta(rutaJson));
        });
    }

    $scope.nuevaRuta = () => {
        $scope.formRuta = {};
    }

    $scope.editarRuta = (ruta) => {
        $scope.formRuta = angular.copy(ruta);
    }

    $scope.cancelarRuta = () => {
        $scope.formRuta = null;
    }

    $scope.guardarRuta = () => {
        $scope.formRuta.ciudad = $scope.ciudadSeleccionada;
        var rutaGuardar = new Ruta($scope.formRuta);

        if ($scope.formRuta.id) {
            RutaServicio.modificar(rutaGuardar).then(() => $scope.cargarRutas());
        } else {
            RutaServicio.agregar(rutaGuardar).then(() => $scope.cargarRutas());
        }
        $scope.formRuta = null;
        $scope.deseleccionarRuta();
    }

    $scope.eliminarRuta = (id) => {
        if (confirm("¿Deseas eliminar esta ruta?")) {
            RutaServicio.eliminar(id).then((respuesta) => {
                if (respuesta) {
                    $scope.deseleccionarRuta();
                    $scope.cargarRutas();
                } else {
                    alert("No se pudo eliminar la ruta (revisa que no tenga paradas)");
                }
            });
        }
    }

    $scope.seleccionarRuta = (ruta) => {
        $scope.rutaSeleccionada = ruta;
        $scope.formParada = null;
        $scope.cargarParadas();
    }

    $scope.deseleccionarRuta = () => {
        $scope.rutaSeleccionada = null;
        $scope.formParada = null;
        $scope.paradas = [];
    }

    /**********  Paradas  **********/

    $scope.cargarParadas = () => {
        ParadaServicio.listarPorRuta($scope.rutaSeleccionada.id).then(data => {
            $scope.paradas = data.map(paradaJson => new Parada(paradaJson));
            $scope.actualizarMapa();
        });
    }

    $scope.nuevaParada = () => {
        $scope.formParada = {
            orden: $scope.paradas.length + 1,
            latitud: $scope.ciudadSeleccionada.latitud,
            longitud: $scope.ciudadSeleccionada.longitud,
            tiempo: 15
        };
    }

    $scope.editarParada = (parada) => {
        $scope.formParada = angular.copy(parada);
    }

    $scope.cancelarParada = () => {
        $scope.formParada = null;
    }

    $scope.guardarParada = () => {
        $scope.formParada.ruta = $scope.rutaSeleccionada;
        var paradaGuardar = new Parada($scope.formParada);

        if ($scope.formParada.id) {
            ParadaServicio.modificar(paradaGuardar).then(() => $scope.cargarParadas());
        } else {
            ParadaServicio.agregar(paradaGuardar).then(() => $scope.cargarParadas());
        }
        $scope.formParada = null;
    }

    $scope.eliminarParada = (id) => {
        if (confirm("¿Deseas eliminar esta parada?")) {
            ParadaServicio.eliminar(id).then((respuesta) => {
                if (respuesta) {
                    $scope.cargarParadas();
                } else {
                    alert("No se pudo eliminar la parada");
                }
            });
        }
    }

    /**********  Mapa  **********/

    $scope.actualizarMapa = () => {
        // $timeout espera a que Angular muestre el contenedor (ng-show) antes de dibujar
        $timeout(() => {
            const contenedorMapa = document.getElementById("mapa-rutas");
            if (!contenedorMapa) return;

            // Si el mapa no existe, se crea por primera vez
            if (!miMapa) {
                miMapa = L.map("mapa-rutas").setView([6.2442, -75.5812], 13);
                L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
                    attribution: "© OpenStreetMap contributors"
                }).addTo(miMapa);
            } else {
                // Si ya existía, se limpian los marcadores y la línea anteriores
                marcadores.forEach(marcador => miMapa.removeLayer(marcador));
                if (lineaRuta) miMapa.removeLayer(lineaRuta);
                marcadores = [];
                lineaRuta = null;
            }

            // Soluciona el mapa en blanco/gris cuando el contenedor estaba oculto
            miMapa.invalidateSize();

            // Se dibuja un marcador por parada y la línea que las une
            const puntos = [];
            $scope.paradas.forEach(parada => {
                if (parada.latitud != null && parada.longitud != null) {
                    const punto = [Number(parada.latitud), Number(parada.longitud)];
                    puntos.push(punto);
                    const marcador = L.marker(punto).addTo(miMapa).bindPopup(`${parada.orden}. ${parada.nombre}`);
                    marcadores.push(marcador);
                }
            });

            if (puntos.length > 1) {
                // Varias paradas: línea punteada y zoom para que se vean todas
                lineaRuta = L.polyline(puntos, {dashArray: "6, 6"}).addTo(miMapa);
                miMapa.fitBounds(lineaRuta.getBounds(), {padding: [20, 20]});
            } else if (puntos.length === 1) {
                // Una sola parada: se centra en ella
                miMapa.setView(puntos[0], 14);
            } else if ($scope.ciudadSeleccionada.latitud != null && $scope.ciudadSeleccionada.longitud != null) {
                // Sin paradas: se centra en la ciudad seleccionada
                miMapa.setView([Number($scope.ciudadSeleccionada.latitud), Number($scope.ciudadSeleccionada.longitud)], 13);
            }
        }, 100);
    }

    $scope.inicializar();
});
