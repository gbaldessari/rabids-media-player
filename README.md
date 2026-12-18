# R.A.B.I.D.S Photos

![Icono de R.A.B.I.D.S Photos](src-tauri/icons/128x128.png)

Visor de imágenes y video para Windows. Corre en esta máquina. No pide cuenta y no tiene servidor propio.

## Qué hace

Abre un archivo, o el primer archivo de una carpeta. En esa carpeta las flechas pasan al anterior y al siguiente. El orden es por nombre, y los números del nombre se comparan como números.

Imágenes: png, jpg, jpeg, jpe, jfif, gif, webp, bmp, svg, avif, ico.
Video: mp4, m4v, webm, mov.

- La rueda acerca y aleja. Se puede ajustar a la ventana o ver el tamaño real. Arrastrar mueve la imagen cuando está ampliada.
- Girar a la izquierda o a la derecha cambia lo que se ve. No reescribe el archivo.
- Recortar y cambiar el tamaño reemplazan el archivo. También se puede guardar una copia. El cambio de tamaño escribe png, jpg, webp, bmp, gif o ico. El lado máximo es 16000 px.
- Copiar pone la imagen en el portapapeles, o copia la ruta.
- La imagen se puede poner como fondo de escritorio o como pantalla de bloqueo.
- Eliminar borra el archivo del disco, después de confirmar.
- En un video se puede reproducir, pausar y silenciar.

El instalador asocia las extensiones de imagen con la aplicación. Un video se abre desde la app o soltándolo en la ventana.

## Teclas

| Tecla | Acción |
| --- | --- |
| Ctrl+O | Abrir. |
| Flecha izquierda, Re Pág, Mayús+Espacio | Archivo anterior. |
| Flecha derecha, Av Pág, Espacio | Archivo siguiente. En un video, Espacio pausa o sigue. |
| Inicio, Fin | Primer y último archivo de la carpeta. |
| +, − | Acercar y alejar. |
| 0 | Ajustar a la ventana. |
| 1 | Tamaño real. |
| Supr | Preguntar si se elimina el archivo. |
| F11 | Pantalla completa. |
| Escape | Cierra el diálogo que está abierto, o sale de pantalla completa. |

## Ajustes

Tema: sistema, claro u oscuro. El tema sistema sigue a Windows.

Idioma: sistema, español, inglés, francés, portugués, alemán, italiano, neerlandés, árabe, chino simplificado, japonés, coreano, ruso, hindi, turco o polaco. Si Windows está en un idioma que la app no tiene, queda en inglés. En árabe la interfaz va de derecha a izquierda.

Puntero: estela al moverlo, y tamaño propio o el de Windows. Si en Windows está desactivada la opción de mostrar animaciones, la estela no aparece.

## Datos

| Qué | Dónde |
| --- | --- |
| Tema, idioma, estela y tamaño del puntero | Almacenamiento de WebView2 de esta app. |
| Posición y tamaño de la ventana | `%LOCALAPPDATA%\com.rabids.photos\window.json`. |

La imagen se lee de la carpeta que abriste. La app no la copia a otro sitio. Desinstalar el programa no borra esa carpeta de datos: hay que borrarla a mano si se quiere quitar.

## Compilar

Hace falta [Bun](https://bun.sh), Rust con el toolchain MSVC (el enlazador sale de Visual Studio Build Tools, carga "Desarrollo para el escritorio con C++") y WebView2. Windows 11 ya trae WebView2.

En esta carpeta:

```powershell
bun install
bun run tauri dev
```

```powershell
bun test
cd src-tauri
cargo test
```

`bun run tauri build` deja el instalador MSI y el de NSIS en `src-tauri/target/release/bundle/`. El instalador no está firmado. Windows SmartScreen puede mostrar "Windows protegió tu PC": Más información, y luego Ejecutar de todas formas.

Windows 10 o 11, 64 bits.

## Licencia

Software libre bajo la [GPL v3](LICENSE), solo la versión 3. Se puede usar, estudiar, modificar y compartir. Quien distribuya una versión modificada tiene que publicar el código fuente con la misma licencia.

Copyright © 2026 Giacomo Baldessari.
