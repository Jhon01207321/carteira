// =========================================================
// SERVICE WORKER: deixa a app abrir mesmo sem internet
// Guarda uma cópia dos ficheiros no iPhone.
// - Código (HTML, CSS, JS): tenta primeiro a internet (assim as atualizações chegam logo);
//   sem internet, usa a cópia guardada.
// - Imagens e letra: usa a cópia guardada (são sempre iguais), e só vai buscar se faltar.
// Em cada atualização da app, sobe o número da VERSAO (ex.: "carteira-v2").
// =========================================================

const VERSAO = "carteira-v8";

const FICHEIROS = [
  "./",
  "index.html",
  "style.css?v=8",
  "app.js?v=8",
  "manifest.json",
  "img/icone-180.png",
  "img/icone-192.png",
  "img/icone-512.png",
  "img/cartao-bordado.jpg",
  "img/cartao-desportivo.jpg",
  "img/cartao-rasgado.jpg",
  "img/cartao-verde.jpg",
  "img/cartao-porto.jpg",
  "img/cartao-noturno.jpg",
  "img/cartao-criacao.jpg"
];

// Instalação: guarda todos os ficheiros
self.addEventListener("install", function (evento) {
  evento.waitUntil(
    caches.open(VERSAO).then(function (cache) {
      return cache.addAll(FICHEIROS);
    })
  );
  self.skipWaiting();   // a versão nova fica ativa logo
});

// Ativação: apaga as cópias de versões antigas
self.addEventListener("activate", function (evento) {
  evento.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.filter(function (nome) {
        return nome !== VERSAO;
      }).map(function (nome) {
        return caches.delete(nome);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

// Cada pedido de ficheiro passa por aqui
self.addEventListener("fetch", function (evento) {
  const pedido = evento.request;
  if (pedido.method !== "GET") {
    return;
  }
  const eImagemOuLetra = pedido.destination === "image" || pedido.destination === "font" ||
    pedido.url.indexOf("fonts.googleapis.com") !== -1;

  if (eImagemOuLetra) {
    // Primeiro a cópia; se não houver, vai à internet e guarda
    evento.respondWith(
      caches.match(pedido).then(function (guardado) {
        return guardado || fetch(pedido).then(function (resposta) {
          const copia = resposta.clone();
          caches.open(VERSAO).then(function (cache) { cache.put(pedido, copia); });
          return resposta;
        });
      })
    );
    return;
  }

  // Código: primeiro a internet (versão mais recente, sem usar cópias antigas
  // do navegador: "no-cache"); sem rede, a cópia guardada
  evento.respondWith(
    fetch(pedido, { cache: "no-cache" }).then(function (resposta) {
      const copia = resposta.clone();
      caches.open(VERSAO).then(function (cache) { cache.put(pedido, copia); });
      return resposta;
    }).catch(function () {
      return caches.match(pedido, { ignoreSearch: true }).then(function (guardado) {
        return guardado || caches.match("index.html");
      });
    })
  );
});
