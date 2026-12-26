# Minha Casa AR

App web (PWA) para visualizar como um cômodo ficaria com móveis, cores de
parede e estilos de piso diferentes — usando a **câmera do celular** ou um
**cômodo 3D** virtual. Feito para testar no Android, direto do navegador,
sem instalar nada (mas dá para instalar como app, ver abaixo).

## O que dá para fazer

- **Modo Câmera AR**: a câmera traseira vira o fundo em tela cheia e os
  móveis 3D ficam sobrepostos à imagem, em tempo real. Arraste para mover,
  ajuste tamanho e rotação no painel. Se o aparelho tiver suporte a
  **WebXR com hit-test**, aparece o botão **“AR real (WebXR)”**, que ancora
  o cômodo no ambiente de verdade (toque no piso detectado para posicionar).
- **Modo Cômodo 3D**: um quarto virtual (paredes, piso, janela, rodapé) com
  órbita por toque/mouse, onde cor da parede e piso mudam de verdade.
- **Catálogo de elementos** com modelos 3D gerados por código (sem arquivos
  externos): roupeiro (2 portas, 3 portas com espelho, closet aberto), cama
  (solteiro, casal com cabeceira estofada, box com baú), TV (parede 43",
  parede 65", com rack), sofá (2 lugares, 3 lugares, com chaise), mesa de
  jantar, cadeiras, escrivaninha, estante, cômoda, criado-mudo, planta,
  luminária de piso, tapete, quadro e espelho. Cada um com variantes de
  modelo e de cor/acabamento (madeira clara/escura, branco, preto, tecidos…).
- **Editar tocando**: selecionar, arrastar pelo piso, girar (slider ou
  90°), mudar tamanho, trocar modelo/cor, duplicar, excluir e **desfazer**.
- **Parede e piso**: paleta de cores + cor personalizada; pisos de madeira
  clara/escura, porcelanato, cimento queimado e carpete (texturas geradas
  por código). No modo câmera, parede/piso aparecem como **prévia** de
  cor/textura sobre a imagem, com controle de intensidade.
- **Projetos**: presets de quarto, sala e escritório já mobiliados, cômodo
  vazio, nome do cômodo e salvamento automático no aparelho
  (`localStorage`).
- **Foto do resultado**: captura câmera + móveis e baixa/compartilha a
  imagem.
- **Privacidade**: a câmera é usada só no seu aparelho. Nada é gravado nem
  enviado para servidor nenhum.

## Como rodar localmente

Não há etapa de build. Basta servir a pasta por HTTP:

```bash
cd casa-ar
python3 -m http.server 8000
# abra http://localhost:8000
```

> A câmera do navegador só funciona em **HTTPS** ou em **localhost**.
> Abrir o `index.html` direto do disco (`file://`) não libera a câmera nem
> os módulos JavaScript.

Na primeira carga é preciso **internet**, porque a biblioteca 3D
([Three.js](https://threejs.org/) 0.160.0) vem de um CDN
(`cdn.jsdelivr.net`, via importmap no `index.html`). Depois disso, o
service worker guarda o app e a biblioteca em cache para abrir offline.

## Como publicar no GitHub Pages

1. Crie um repositório no GitHub e envie estes arquivos para a branch
   `main` (a raiz do repositório é a raiz do site).
2. No repositório, vá em **Settings → Pages** e, em *Build and deployment*,
   escolha **GitHub Actions** como fonte.
3. O workflow em `.github/workflows/pages.yml` já publica o site a cada
   push na `main`. O endereço fica algo como
   `https://SEU-USUARIO.github.io/SEU-REPOSITORIO/`.
4. Abra esse endereço no celular (é HTTPS, então a câmera funciona),
   permita o acesso à câmera e teste. No Chrome Android, o menu
   **“Adicionar à tela inicial”** instala o app como PWA.

## Como usar no celular

1. Abra o site e escolha **Câmera AR** (permita a câmera) ou **Cômodo 3D**.
2. Toque em **Adicionar** para colocar móveis; toque num móvel para
   selecionar e arraste para mover.
3. No painel do elemento, troque modelo/cor, gire e ajuste o tamanho.
4. Em **Parede/piso**, mude a cor da parede e o estilo do piso.
5. Use o botão de foto (canto superior) para salvar/compartilhar o
   resultado.

## Limitações honestas

- **WebXR depende do aparelho e do navegador** (Chrome Android com ARCore
  costuma funcionar; iPhone/Safari não oferece `immersive-ar`). Sem WebXR,
  o modo câmera sobreposta continua funcionando, mas os móveis não ficam
  “ancorados” no ambiente — a escala é ajustável manualmente.
- **Prévia de parede/piso na câmera é simulação**: é uma camada de cor e
  textura sobre a imagem, não uma detecção real das superfícies do cômodo.
  No modo 3D, a aplicação é exata na cena virtual.
- **Medidas aproximadas**: os modelos têm tamanhos realistas em metros
  (ex.: roupeiro de 3 portas com 1,80 m), mas são representações
  simplificadas. Use o ajuste de tamanho para conferir proporções no seu
  espaço antes de comprar qualquer móvel.
- O projeto salvo fica **neste navegador/aparelho** (`localStorage`); não há
  conta nem sincronização entre dispositivos.
- A foto composta no modo câmera aproxima a prévia de parede/piso; o que
  você vê na tela é a referência principal.

## Estrutura

```
casa-ar/
├── index.html                  # página e interface (pt-BR)
├── manifest.webmanifest        # PWA
├── service-worker.js           # cache offline
├── assets/
│   ├── styles.css              # visual mobile-first
│   ├── app.js                  # câmera, cena, interações, projetos
│   ├── models.js               # catálogo e modelos 3D procedurais
│   └── textures.js             # pisos/arte gerados em canvas
├── icons/                      # ícones SVG do app
└── .github/workflows/pages.yml # publicação no GitHub Pages
```

Sem build, sem dependências instaladas: só HTML, CSS e JavaScript em
módulos, com o Three.js carregado do CDN.
