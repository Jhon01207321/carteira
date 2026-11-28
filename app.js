// =========================================================
// PRÉ-VISUALIZAÇÃO NO PC (moldura do iPhone 15)
// No iPhone nada disto acontece: a app abre normal em ecrã inteiro.
// =========================================================

// Lê o que vem depois do "?" no endereço da página
const parametros = new URLSearchParams(window.location.search);

// Se o endereço tiver "?previsualizacao=1", esta página está DENTRO da moldura
const dentroDaPrevisualizacao = parametros.has("previsualizacao");

if (dentroDaPrevisualizacao) {
  // Dentro da moldura: ativa as medidas fixas do notch e da barra de gestos (ver style.css, secção 10)
  document.documentElement.classList.add("em-previsualizacao");

} else if (window.self === window.top) {
  // Página principal (não está dentro de outra página)

  // Considera "computador" uma janela larga com rato ou trackpad
  const modoComputador = window.matchMedia("(min-width: 700px) and (hover: hover) and (pointer: fine)");

  // A janela (iframe) onde a app vai abrir dentro do telemóvel desenhado
  const ecra = document.getElementById("ecra-telemovel");

  function atualizarPrevisualizacao() {
    const mostrarMoldura = modoComputador.matches;

    // Liga ou desliga a classe que mostra a moldura e esconde a app normal
    document.documentElement.classList.toggle("modo-previsualizacao", mostrarMoldura);

    if (!mostrarMoldura) {
      return; // Telemóvel: não faz mais nada
    }

    // Abre a própria app dentro do ecrã desenhado (só da primeira vez)
    if (!ecra.getAttribute("src")) {
      ecra.src = "index.html?previsualizacao=1";
    }

    // Calcula quanto é preciso encolher o telemóvel para caber na janela
    const larguraDisponivel = window.innerWidth - 64;
    const alturaDisponivel = Math.max(1, window.innerHeight - 100);
    const escala = Math.min(1, larguraDisponivel / 417, alturaDisponivel / 876);

    // Passa a escala ao CSS
    document.documentElement.style.setProperty("--escala-telemovel", escala);
  }

  atualizarPrevisualizacao();                                       // corre logo ao abrir
  window.addEventListener("resize", atualizarPrevisualizacao);      // e sempre que a janela muda de tamanho
  modoComputador.addEventListener("change", atualizarPrevisualizacao);
}


// =========================================================
// DADOS (localStorage)
// Tudo fica num só objeto com 3 listas: carteiras, movimentos e assinaturas.
// Os valores estão em CÊNTIMOS (7,50 € = 750) para as contas saírem sempre certas.
// =========================================================

// Nome da "gaveta" no localStorage. O "-v2" é para começar do zero:
// os dados de exemplo antigos ficaram na gaveta "carteira-dados" e deixam de ser usados
const CHAVE = "carteira-dados-v2";

// Dados da primeira vez que a app abre: tudo vazio
function dadosIniciais() {
  return {
    proximoId: 0,
    carteiras: [],
    movimentos: [],
    assinaturas: [],
    objetivos: [],
    titulosRapidos: [],
    entradasFixas: [],
    ultimaCopia: ""
  };
}

// Lê os dados guardados. Se ainda não houver nada, começa vazio
function carregarDados() {
  let texto = null;
  try {
    texto = localStorage.getItem(CHAVE);
  } catch (erro) {
    return dadosIniciais();                     // armazenamento bloqueado: começa vazio
  }
  if (texto === null) {
    return dadosIniciais();
  }
  try {
    return prepararDados(JSON.parse(texto));    // texto -> objeto
  } catch (erro) {
    // Dados estragados: guarda o texto à parte (para não se perder) e começa vazio
    try {
      localStorage.setItem(CHAVE + "-estragados", texto);
    } catch (e) { /* sem espaço: não há mais nada a fazer */ }
    return dadosIniciais();
  }
}

// Junta o que falta a dados antigos (ou importados de uma cópia antiga)
function prepararDados(guardados) {
  // Listas principais: se faltarem (ficheiro antigo ou incompleto), ficam vazias
  if (!guardados || typeof guardados !== "object") {
    throw new Error("Dados inválidos");
  }
  if (!Array.isArray(guardados.carteiras)) {
    guardados.carteiras = [];
  }
  if (!Array.isArray(guardados.movimentos)) {
    guardados.movimentos = [];
  }
  if (!Array.isArray(guardados.assinaturas)) {
    guardados.assinaturas = [];
  }
  if (typeof guardados.proximoId !== "number") {
    // o próximo id tem de ser maior do que todos os que já existem
    let maior = 0;
    const listas = [guardados.carteiras, guardados.movimentos, guardados.assinaturas];
    for (let l = 0; l < listas.length; l++) {
      for (let i = 0; i < listas[l].length; i++) {
        maior = Math.max(maior, listas[l][i].id || 0, listas[l][i].transferenciaId || 0);
      }
    }
    guardados.proximoId = maior;
  }
  // Dados guardados antes de existirem objetivos: junta a lista vazia
  if (!guardados.objetivos) {
    guardados.objetivos = [];
  }
  // Dados guardados antes de existirem títulos rápidos: junta a lista vazia
  if (!guardados.titulosRapidos) {
    guardados.titulosRapidos = [];
  }
  // Dados guardados antes de existirem entradas fixas e cópias de segurança
  if (!guardados.entradasFixas) {
    guardados.entradasFixas = [];
  }
  if (guardados.ultimaCopia === undefined) {
    guardados.ultimaCopia = "";
  }
  // Estilos de cartão antigos (eram 10) passam para o mais parecido dos 5 novos
  // ("verde" não entra aqui: agora é o estilo novo "Verde e ouro")
  const ESTILO_NOVO = { titanio: "cinza", carbono: "preto", champanhe: "branco", perola: "branco", azul: "grafite" };
  for (let i = 0; i < guardados.carteiras.length; i++) {
    const cor = guardados.carteiras[i].cor;
    if (ESTILO_NOVO[cor]) {
      guardados.carteiras[i].cor = ESTILO_NOVO[cor];
    }
  }
  // Objetivos da versão anterior (ligados a carteiras) passam ao formato novo
  for (let i = 0; i < guardados.objetivos.length; i++) {
    const o = guardados.objetivos[i];
    if (o.guardadoFora === undefined) {
      o.guardadoFora = o.carteiraId ? 0 : (o.guardado || 0);
      delete o.carteiraId;
      delete o.guardado;
    }
  }
  // Transferências "partidas" (só com uma das duas partes): a parte que falta
  // passa a ser "Outro", para a transferência continuar a abrir e a contar bem
  const partes = {};
  for (let i = 0; i < guardados.movimentos.length; i++) {
    const m = guardados.movimentos[i];
    if (m.transferenciaId) {
      partes[m.transferenciaId] = (partes[m.transferenciaId] || []).concat([m]);
    }
  }
  for (const id in partes) {
    if (partes[id].length === 1) {
      const m = partes[id][0];
      guardados.proximoId = guardados.proximoId + 1;
      guardados.movimentos.push({
        id: guardados.proximoId, titulo: m.titulo, descricao: m.descricao,
        valor: -m.valor, carteiraId: null, data: m.data, transferenciaId: m.transferenciaId
      });
    }
  }
  return guardados;
}

// Guarda os dados (objeto -> texto)
function guardarDados() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(dados));
  } catch (erro) {
    // Sem espaço ou armazenamento bloqueado: avisa (os dados ficam só até fechar a app)
    alert("Não foi possível guardar os dados neste iPhone. Faz uma cópia de segurança.");
  }
}

// Dá um id novo e único sempre que é preciso criar alguma coisa
function novoId() {
  dados.proximoId = dados.proximoId + 1;
  return dados.proximoId;
}

let dados = carregarDados();


// =========================================================
// CONTAS E FORMATOS
// =========================================================

// Saldo de uma carteira = saldo inicial + soma dos movimentos dela
function saldoDaCarteira(carteira) {
  let saldo = carteira.saldoInicial;
  for (let i = 0; i < dados.movimentos.length; i++) {
    if (dados.movimentos[i].carteiraId === carteira.id) {
      saldo = saldo + dados.movimentos[i].valor;
    }
  }
  return saldo;
}

// Saldo total = soma dos saldos de todas as carteiras
function saldoTotal() {
  let total = 0;
  for (let i = 0; i < dados.carteiras.length; i++) {
    total = total + saldoDaCarteira(dados.carteiras[i]);
  }
  return total;
}

// Procura uma carteira pelo id
function procurarCarteira(id) {
  for (let i = 0; i < dados.carteiras.length; i++) {
    if (dados.carteiras[i].id === id) {
      return dados.carteiras[i];
    }
  }
  return null;
}

// Cêntimos -> texto em euros, à portuguesa: 750 -> "7,50 €"
const formatoEuro = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });

// "Esconder valores" (definição): guardada à parte, só neste iPhone
let valoresEscondidos = localStorage.getItem("carteira-esconder") === "1";
const ESCONDIDO = "•••••";

function euros(centimos) {
  if (valoresEscondidos) {
    return ESCONDIDO;
  }
  return formatoEuro.format(centimos / 100);
}

// Igual, mas com sinal à frente: 2000 -> "+20,00 €" e -80 -> "-0,80 €"
function eurosComSinal(centimos) {
  if (valoresEscondidos) {
    return ESCONDIDO;                                 // escondido: nem o sinal aparece
  }
  if (centimos > 0) {
    return "+" + euros(centimos);
  }
  return euros(centimos);
}

// "2026-11-28" -> "28 nov"
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function dataCurta(data) {
  const relativa = dataRelativa(data);                // "Hoje", "Ontem", "Amanhã" ou ""
  if (relativa !== "") {
    return relativa;
  }
  const partes = data.split("-");                     // ["2026", "11", "28"]
  const dia = Number(partes[2]);
  const mes = MESES[Number(partes[1]) - 1];
  return dia + " " + mes;
}

// Dia de hoje mais (ou menos) alguns dias, no formato "2026-11-28"
function diaComDiferenca(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// Devolve "Hoje", "Ontem" ou "Amanhã" se a data for um desses dias; senão devolve ""
function dataRelativa(data) {
  if (data === diaComDiferenca(0)) {
    return "Hoje";
  }
  if (data === diaComDiferenca(-1)) {
    return "Ontem";
  }
  if (data === diaComDiferenca(1)) {
    return "Amanhã";
  }
  return "";
}

// "2026-11-28" -> "28 de novembro de 2026"
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function dataLonga(data) {
  const relativa = dataRelativa(data);
  if (relativa !== "") {
    return relativa;
  }
  const partes = data.split("-");
  return Number(partes[2]) + " de " + MESES_LONGOS[Number(partes[1]) - 1] + " de " + partes[0];
}

// Data de hoje no formato "2026-11-28"
function hoje() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");   // 3 -> "03"
  const dia = String(agora.getDate()).padStart(2, "0");
  return ano + "-" + mes + "-" + dia;
}


// =========================================================
// CAMPOS DE DATA: mostram "Hoje", "Ontem", "Amanhã" ou a data (28/11/2026)
// =========================================================

// Texto a mostrar para o valor de um campo de data
function textoDoCampoData(valor) {
  if (valor === "") {
    return "Escolher data";
  }
  const relativa = dataRelativa(valor);
  if (relativa !== "") {
    return relativa;
  }
  const partes = valor.split("-");
  return partes[2] + "/" + partes[1] + "/" + partes[0];
}

// Atualiza o texto de todos os campos de data (chamar depois de mudar um valor no código)
function sincronizarDatas() {
  const caixas = document.querySelectorAll(".campo-data[data-campo]");
  for (let i = 0; i < caixas.length; i++) {
    const campo = document.getElementById(caixas[i].dataset.campo);
    caixas[i].querySelector(".campo-data-texto").textContent = textoDoCampoData(campo.value);
    // Se estava a escrever à mão, volta ao texto normal
    caixas[i].querySelector(".campo-data-escrever").classList.add("escondido");
    caixas[i].querySelector(".campo-data-texto").classList.remove("escondido");
    caixas[i].querySelector(".lista-datas").classList.add("escondido");
  }
}

// Nomes e dias de cada opção da lista
const OPCOES_DATA = {
  hoje:   { nome: "Hoje",   dias: 0 },
  ontem:  { nome: "Ontem",  dias: -1 },
  amanha: { nome: "Amanhã", dias: 1 },
  outra:  { nome: "Outra data" }
};

// "28/11/2026" -> "2026-11-28". Devolve "" se a data não existir (ex.: 31/02/2026)
function lerDataEscrita(texto) {
  const partes = texto.split("/");
  if (partes.length !== 3 || partes[2].length !== 4) {
    return "";
  }
  const dia = Number(partes[0]);
  const mes = Number(partes[1]);
  const ano = Number(partes[2]);
  const d = new Date(ano, mes - 1, dia);
  // Se o dia "deu a volta" (ex.: 31/02 vira 3/03), a data não existe
  if (d.getDate() !== dia || d.getMonth() !== mes - 1) {
    return "";
  }
  return ano + "-" + String(mes).padStart(2, "0") + "-" + String(dia).padStart(2, "0");
}

const caixasData = document.querySelectorAll(".campo-data[data-campo]");
for (let i = 0; i < caixasData.length; i++) {
  const caixa = caixasData[i];
  const campo = document.getElementById(caixa.dataset.campo);
  const texto = caixa.querySelector(".campo-data-texto");
  const escrever = caixa.querySelector(".campo-data-escrever");
  const lista = caixa.querySelector(".lista-datas");

  // Cria os botões da lista (ex.: Hoje, Ontem, Outra data)
  const opcoes = caixa.dataset.opcoes.split(",");
  for (let k = 0; k < opcoes.length; k++) {
    const opcao = OPCOES_DATA[opcoes[k]];
    const botao = criar("button", "", opcao.nome);
    botao.type = "button";
    botao.addEventListener("click", function (evento) {
      evento.stopPropagation();   // para o toque não voltar a abrir a lista
      lista.classList.add("escondido");
      if (opcoes[k] === "outra") {
        // Passa a escrever à mão
        texto.classList.add("escondido");
        escrever.classList.remove("escondido");
        escrever.value = "";
        escrever.focus();
      } else {
        campo.value = diaComDiferenca(opcao.dias);
        sincronizarDatas();
      }
    });
    lista.appendChild(botao);
  }

  // Tocar na caixa abre ou fecha a lista (menos quando se está a escrever à mão)
  caixa.addEventListener("click", function (evento) {
    if (evento.target === escrever) {
      return;
    }
    lista.classList.toggle("escondido");
  });

  // Ao escrever, as barras aparecem sozinhas: "28112026" -> "28/11/2026"
  escrever.addEventListener("input", function () {
    const numeros = escrever.value.replace(/[^0-9]/g, "").slice(0, 8);
    let formatado = numeros.slice(0, 2);
    if (numeros.length > 2) {
      formatado = formatado + "/" + numeros.slice(2, 4);
    }
    if (numeros.length > 4) {
      formatado = formatado + "/" + numeros.slice(4, 8);
    }
    escrever.value = formatado;
    // Data completa e válida: guarda-a logo
    const lida = lerDataEscrita(formatado);
    if (lida !== "") {
      campo.value = lida;
    }
  });

  // Ao sair da caixa (ou carregar em Enter), volta a mostrar o texto ("Hoje", "26/11/2026"...)
  escrever.addEventListener("blur", sincronizarDatas);
  escrever.addEventListener("keydown", function (evento) {
    if (evento.key === "Enter") {
      evento.preventDefault();
      escrever.blur();
    }
  });
}

// Tocar fora de uma caixa de data fecha a lista dela
document.addEventListener("click", function (evento) {
  const listas = document.querySelectorAll(".lista-datas");
  for (let i = 0; i < listas.length; i++) {
    if (!listas[i].parentElement.contains(evento.target)) {
      listas[i].classList.add("escondido");
    }
  }
});


// =========================================================
// ASSINATURAS: cobranças automáticas
// Corre sempre que a app abre. Cada assinatura que já passou da data
// e ainda não foi cobrada gera um movimento NA DATA EM QUE EXPIROU.
// Depois fica "renovada" até a pessoa escrever a nova data (assim nunca cobra duas vezes).
// =========================================================

// Nome do que paga uma assinatura: a carteira, ou "Outro" (cartão que não está na app)
function nomePagamento(assinatura) {
  if (!assinatura.carteiraId) {
    return "Outro";
  }
  const carteira = procurarCarteira(assinatura.carteiraId);
  return carteira ? carteira.nome : "Carteira apagada";
}

function processarAssinaturas() {
  const dataDeHoje = hoje();
  let houveMudancas = false;

  for (let i = 0; i < dados.assinaturas.length; i++) {
    const assinatura = dados.assinaturas[i];

    // As datas "AAAA-MM-DD" podem ser comparadas como texto: "2026-11-26" <= "2026-11-28"
    if (!assinatura.renovada && assinatura.dataExpiracao <= dataDeHoje) {
      // Paga com "Outro": não desconta de nenhum cartão, só marca como renovada
      if (!assinatura.carteiraId) {
        assinatura.renovada = true;
        houveMudancas = true;
        continue;
      }
      dados.movimentos.push({
        id: novoId(),
        titulo: assinatura.titulo,
        descricao: "Renovação automática",
        valor: -assinatura.precoRenovacao,          // sai dinheiro, por isso é negativo
        carteiraId: assinatura.carteiraId,
        data: assinatura.dataExpiracao,
        assinaturaId: assinatura.id
      });
      assinatura.renovada = true;
      houveMudancas = true;
    }
  }

  if (houveMudancas) {
    guardarDados();
  }
}


// =========================================================
// ENTRADAS FIXAS: criadas sozinhas no dia certo de cada mês
// Cada uma: { id, titulo, valor, carteiraId, dia, ultimoMes }
// "ultimoMes" ("2026-11") = último mês em que a entrada já foi criada.
// Se a app estiver fechada no dia, a entrada é criada da próxima vez que abrir, com a data certa.
// =========================================================

// Número de dias de um mês (mes de 1 a 12). O dia 0 do mês seguinte é o último deste
function diasNoMes(ano, mes) {
  return new Date(ano, mes, 0).getDate();
}

// Dia em que a entrada cai num certo mês (se o dia for 31 e o mês tiver 30, fica 30)
function dataDaEntrada(entrada, ano, mes) {
  const dia = Math.min(entrada.dia, diasNoMes(ano, mes));
  return ano + "-" + String(mes).padStart(2, "0") + "-" + String(dia).padStart(2, "0");
}

function processarEntradasFixas() {
  const dataDeHoje = hoje();
  let houveMudancas = false;

  for (let i = 0; i < dados.entradasFixas.length; i++) {
    const entrada = dados.entradasFixas[i];
    let ano = Number(entrada.ultimoMes.slice(0, 4));
    let mes = Number(entrada.ultimoMes.slice(5, 7));

    // Avança mês a mês até chegar a um dia que ainda não passou
    while (true) {
      mes = mes + 1;
      if (mes === 13) {
        mes = 1;
        ano = ano + 1;
      }
      const data = dataDaEntrada(entrada, ano, mes);
      if (data > dataDeHoje) {
        break;   // ainda não chegou: fica para depois
      }
      dados.movimentos.push({
        id: novoId(),
        titulo: entrada.titulo,
        descricao: "Entrada fixa",
        valor: entrada.valor,
        carteiraId: entrada.carteiraId,
        data: data,
        entradaFixaId: entrada.id
      });
      entrada.ultimoMes = ano + "-" + String(mes).padStart(2, "0");
      houveMudancas = true;
    }
  }

  if (houveMudancas) {
    guardarDados();
  }
}


// =========================================================
// DESENHAR O ECRÃ INICIAL A PARTIR DOS DADOS
// =========================================================

const carrossel = document.getElementById("carrossel");
const listaMovimentos = document.getElementById("lista-movimentos");

// Lista dos cartões que estão no carrossel (incluindo "Nova carteira").
// É "let" porque, sempre que o ecrã é redesenhado, os cartões são novos e temos de os ir buscar outra vez
let cartoes = [];

// Cria um elemento com uma classe e (opcionalmente) um texto.
// Usa textContent, assim um título com "<" ou ">" nunca estraga o HTML
function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) {
    elemento.className = classe;
  }
  if (texto !== undefined) {
    elemento.textContent = texto;
  }
  return elemento;
}

// Logótipo "veon" (desenho vetorial): usa a cor do texto do cartão (currentColor),
// por isso fica claro nos cartões escuros e escuro nos claros
const LOGO_VEON =
  '<svg class="cartao-logo" viewBox="0 0 1417 286" aria-hidden="true">' +
  '<path fill="currentColor" fill-rule="evenodd" d="M544.5 280.9 C492.4 274.7 449.4 251.5 426.8 217.5 C419.6 206.7 416.9 201.2 412.1 187.7 C404.1 165.0 403.1 134.5 409.5 109.0 C422.5 57.3 465.7 21.2 530.6 8.1 C545.1 5.1 557.2 4.0 575.3 4.0 C610.0 4.0 638.8 10.0 665.7 22.9 C703.2 41.0 723.7 66.4 732.2 105.5 C734.3 115.1 735.9 149.4 734.6 156.4 L733.9 160.0 L607.5 160.0 C482.8 160.0 481.0 160.0 481.0 161.9 C481.0 163.0 482.1 167.4 483.5 171.8 C491.3 196.4 513.7 214.3 545.9 221.6 C556.9 224.1 583.8 224.6 596.1 222.5 C617.0 219.0 634.7 210.5 647.0 198.1 L653.5 191.5 L688.5 191.2 C707.7 191.0 724.9 191.1 726.7 191.5 L730.0 192.1 L727.5 198.6 C721.4 214.8 713.1 226.9 698.6 240.7 C678.3 260.1 651.1 272.6 615.0 279.0 C604.7 280.9 598.1 281.3 577.5 281.6 C563.8 281.7 548.9 281.4 544.5 280.9 Z M883.5 280.5 C853.5 276.3 828.4 267.2 806.5 252.5 C778.0 233.5 760.0 207.4 752.8 174.5 C750.0 161.5 749.2 132.0 751.3 118.4 C760.5 60.4 804.7 20.7 874.9 7.4 C899.6 2.7 936.2 3.0 961.1 8.0 C1030.6 22.1 1073.2 63.0 1080.1 122.2 C1081.5 134.8 1080.8 157.4 1078.5 168.8 C1073.3 195.6 1062.0 217.1 1043.5 235.5 C1022.0 257.1 993.7 271.2 956.9 278.6 C944.9 281.0 940.9 281.3 918.5 281.6 C900.9 281.8 890.6 281.5 883.5 280.5 Z M167.9 233.2 C154.4 209.7 126.0 160.4 104.9 123.6 C70.6 63.8 65.7 55.8 59.5 49.2 C46.6 35.4 29.3 24.6 10.8 18.8 L3.5 16.5 L11.0 16.2 C15.1 16.0 42.3 16.1 71.5 16.3 C130.4 16.7 132.2 16.9 145.7 23.5 C159.0 30.1 158.8 29.7 199.2 110.0 C219.0 149.3 235.3 181.6 235.4 181.8 C235.7 182.1 267.2 126.1 306.7 55.0 C318.5 33.8 328.5 16.2 328.9 15.7 C329.3 15.3 351.5 15.1 378.2 15.2 L426.8 15.5 L415.8 35.0 C383.2 92.9 344.7 159.9 304.5 228.5 C294.5 245.6 284.2 263.2 281.6 267.8 L276.8 276.0 L234.7 276.0 L192.5 276.0 L167.9 233.2 Z M1097.2 191.2 L1097.5 106.5 L1100.2 97.0 C1109.8 62.3 1129.7 38.4 1162.5 22.4 C1177.4 15.1 1192.9 10.2 1211.5 6.9 C1223.3 4.8 1227.4 4.5 1255.5 4.5 C1280.6 4.5 1288.7 4.9 1298.0 6.3 C1320.6 9.9 1337.0 14.9 1353.0 23.1 C1383.1 38.5 1402.1 62.7 1410.3 95.9 C1412.3 104.2 1412.4 107.3 1412.7 190.2 L1413.1 276.0 L1371.1 276.0 L1329.0 276.0 L1329.0 198.2 C1329.0 111.8 1329.0 112.5 1322.4 99.9 C1315.1 86.0 1300.0 75.0 1282.0 70.6 C1270.8 67.8 1253.2 66.7 1240.7 67.9 C1208.0 71.1 1186.7 84.9 1178.1 108.3 L1175.5 115.5 L1175.2 195.8 L1174.9 276.0 L1135.9 276.0 L1096.9 276.0 L1097.2 191.2 Z M945.5 216.6 C964.7 211.6 983.6 200.0 993.3 187.5 C998.2 181.0 1003.6 170.1 1005.5 162.5 C1009.3 147.9 1008.4 127.7 1003.3 113.6 C995.9 93.0 977.9 76.7 953.9 68.6 C940.9 64.2 928.6 62.7 910.5 63.3 C891.0 63.9 879.5 66.6 864.5 73.9 C836.8 87.5 823.0 109.9 823.0 141.1 C823.0 156.2 824.9 165.3 830.4 176.5 C841.3 198.6 862.6 212.7 893.5 218.5 C906.4 220.9 932.7 219.9 945.5 216.6 Z M661.8 109.8 C660.2 102.5 653.8 91.0 648.0 85.0 C638.0 74.6 623.9 66.8 607.4 62.5 C563.5 51.1 514.1 63.4 492.7 91.1 C488.5 96.6 483.8 105.8 482.5 111.2 L481.8 114.0 L572.3 114.0 L662.8 114.0 L661.8 109.8 Z"></path></svg>';

// Chip EMV desenhado ao pormenor (8 contactos, como os verdadeiros).
// As ranhuras entre contactos são desenhadas duas vezes: uma linha escura (o corte)
// e, meio píxel abaixo, uma linha clara (a luz a bater na aresta) -> parecem gravadas
const RANHURAS_CHIP =
  "M17 0 V12.4 Q17 15 19.4 15 H20.6 " +            // ranhura esquerda de cima, a curvar para a ilha
  "M17 38 V25.6 Q17 23 19.4 23 H20.6 " +           // ranhura esquerda de baixo
  "M35 0 V12.4 Q35 15 32.6 15 H31.4 " +            // ranhura direita de cima
  "M35 38 V25.6 Q35 23 32.6 23 H31.4 " +           // ranhura direita de baixo
  "M0 13 H11 Q14 13 14 16 V22 Q14 25 11 25 H0 " +  // contacto do meio, à esquerda
  "M52 13 H41 Q38 13 38 16 V22 Q38 25 41 25 H52 " + // contacto do meio, à direita
  "M26 0 V9 M26 38 V29 " +                         // divisões de cima e de baixo, ao centro
  "M23.4 9 H28.6 Q31.4 9 31.4 11.8 V26.2 Q31.4 29 28.6 29 H23.4 Q20.6 29 20.6 26.2 V11.8 Q20.6 9 23.4 9 Z"; // ilha central

// Zonas dos contactos (para dar um tom ligeiramente diferente a cada um)
const CONTACTOS_CHIP =
  '<rect x="21.1" y="9.5" width="9.8" height="19" rx="2.6"/>' +          // ilha central
  '<path d="M0.5 13.5 H10.8 Q13.5 13.5 13.5 16.2 V21.8 Q13.5 24.5 10.8 24.5 H0.5 Z"/>' +   // meio esquerda
  '<path d="M51.5 13.5 H41.2 Q38.5 13.5 38.5 16.2 V21.8 Q38.5 24.5 41.2 24.5 H51.5 Z"/>';  // meio direita

const CHIP_SVG =
  '<svg viewBox="0 0 52 38" aria-hidden="true">' +
  // 1. base de metal, riscos de escovado, brilho e volume
  '<rect x="0.5" y="0.5" width="51" height="37" rx="7.5" fill="url(#chip-metal)"/>' +
  '<rect x="0.5" y="0.5" width="51" height="37" rx="7.5" fill="#fff" filter="url(#chip-escovado)" opacity="0.22"/>' +
  '<g fill="url(#chip-contacto)">' + CONTACTOS_CHIP + '</g>' +
  '<rect x="0.5" y="0.5" width="51" height="37" rx="7.5" fill="url(#chip-brilho)"/>' +
  '<rect x="0.5" y="0.5" width="51" height="37" rx="7.5" fill="url(#chip-reflexo)"/>' +
  '<rect x="0.5" y="0.5" width="51" height="37" rx="7.5" fill="url(#chip-volume)"/>' +
  // 2. ranhuras finas: aresta de luz (meio píxel abaixo) + corte escuro
  '<g clip-path="url(#chip-forma)">' +
  '<path d="' + RANHURAS_CHIP + '" fill="none" stroke="#ffffff" stroke-opacity="0.8" stroke-width="0.45" transform="translate(0 0.45)"/>' +
  '<path d="' + RANHURAS_CHIP + '" fill="none" stroke="#5e5d5b" stroke-opacity="0.9" stroke-width="0.55" stroke-linecap="round"/>' +
  '</g>' +
  // 3. aresta do chip: fio de luz por dentro e contorno fino por fora
  '<rect x="1.1" y="1.1" width="49.8" height="35.8" rx="6.9" fill="none" stroke="#ffffff" stroke-opacity="0.65" stroke-width="0.45"/>' +
  '<rect x="0.5" y="0.5" width="51" height="37" rx="7.5" fill="none" stroke="#7a7977" stroke-width="0.6"/>' +
  '</svg>';

// Cria o cartão de uma carteira (inspirado em cartões de metal mate):
// nome em cima, chip, e em baixo o saldo à esquerda e o logótipo à direita
function criarCartao(carteira) {
  const cartao = criar("article", "cartao cor-" + carteira.cor);
  cartao.dataset.id = carteira.id;                    // guarda o id no próprio cartão

  const topo = criar("div", "cartao-topo");
  topo.appendChild(criar("p", "cartao-nome", carteira.nome));

  const base = criar("div", "cartao-base");
  const saldo = criar("div", "cartao-saldo-bloco");
  saldo.appendChild(criar("p", "cartao-legenda", "Saldo"));
  saldo.appendChild(criar("p", "cartao-saldo", euros(saldoDaCarteira(carteira))));
  base.appendChild(saldo);
  base.insertAdjacentHTML("beforeend", LOGO_VEON);

  cartao.appendChild(topo);
  const chip = criar("div", "cartao-chip");
  chip.innerHTML = CHIP_SVG;
  cartao.appendChild(chip);
  cartao.appendChild(base);
  return cartao;
}

// Linha de uma transferência na lista do Início.
// Cor do valor: entre duas carteiras = branco (só mudou de sítio);
// para "Outro" = vermelho com "−" (saiu); de "Outro" = verde com "+" (entrou)
function linhaDeTransferencia(saida, semData) {
  const partes = partesDaTransferencia(saida.transferenciaId);
  const deId = partes.saida ? partes.saida.carteiraId : null;
  const paraId = partes.entrada ? partes.entrada.carteiraId : null;
  const valor = -saida.valor;

  const linha = criar("li", "movimento");
  linha.dataset.transferencia = saida.transferenciaId;

  const info = criar("div", "movimento-info");
  info.appendChild(criar("p", "movimento-titulo", saida.titulo));
  info.appendChild(criar("p", "movimento-detalhe",
    nomeDaCarteira(deId) + " → " + nomeDaCarteira(paraId) + (semData ? "" : " · " + dataCurta(saida.data))));

  let classe = "movimento-valor";
  let texto = euros(valor);
  if (!paraId) {
    classe = "movimento-valor saida";
    texto = "-" + euros(valor);
  } else if (!deId) {
    classe = "movimento-valor entrada";
    texto = "+" + euros(valor);
  }

  linha.appendChild(info);
  linha.appendChild(criar("p", classe, texto));
  return linha;
}

// Desenha o topo, os cartões e a lista de movimentos
// Números grandes: em vez de cortar com "…", a letra encolhe até caber (no máximo até 60%)
// Só funciona em elementos que estão à vista (os escondidos medem 0)
function encaixarTexto(elemento) {
  if (!elemento.dataset.tamanho) {
    elemento.style.fontSize = "";
    elemento.dataset.tamanho = parseFloat(getComputedStyle(elemento).fontSize);
  }
  const maximo = Number(elemento.dataset.tamanho);
  let tamanho = maximo;
  elemento.style.fontSize = tamanho + "px";
  while (elemento.scrollWidth > elemento.clientWidth + 0.5 && tamanho > maximo * 0.6) {
    tamanho = tamanho - 1;
    elemento.style.fontSize = tamanho + "px";
  }
}

// Encaixa todos os números grandes que estão à vista
function encaixarNumeros() {
  const numeros = document.querySelectorAll(".saldo, .cartao-saldo");
  for (let i = 0; i < numeros.length; i++) {
    if (numeros[i].offsetParent !== null) {
      encaixarTexto(numeros[i]);
    }
  }
}

// O saldo total "conta" até ao valor novo (rápido no início, devagar no fim)
let saldoMostrado = 0;
let animacaoSaldo = null;

function contarSaldo(alvo) {
  const elemento = document.getElementById("saldo");
  const inicio = saldoMostrado;
  const duracao = 650;
  let comeco = null;
  cancelAnimationFrame(animacaoSaldo);
  if (inicio === alvo || valoresEscondidos) {
    saldoMostrado = alvo;
    elemento.textContent = euros(alvo);
    encaixarTexto(elemento);
    return;
  }
  function passo(tempo) {
    if (comeco === null) {
      comeco = tempo;
    }
    const t = Math.min((tempo - comeco) / duracao, 1);
    const suave = 1 - Math.pow(1 - t, 3);         // "ease-out": abranda no fim
    saldoMostrado = Math.round(inicio + (alvo - inicio) * suave);
    elemento.textContent = euros(saldoMostrado);
    encaixarTexto(elemento);
    if (t < 1) {
      animacaoSaldo = requestAnimationFrame(passo);
    }
  }
  animacaoSaldo = requestAnimationFrame(passo);
}

// Todos os movimentos, do mais recente para o mais antigo.
// Cada transferência tem 2 partes; aqui fica só UMA (a parte da saída)
function movimentosOrdenados() {
  const lista = dados.movimentos.filter(function (m) {
    return !m.transferenciaId || m.valor < 0;
  });
  lista.sort(function (a, b) {
    if (a.data !== b.data) {
      return a.data < b.data ? 1 : -1;                // data mais recente primeiro
    }
    return b.id - a.id;                               // no mesmo dia, o último criado primeiro
  });
  return lista;
}

// Cria a linha (<li>) de um movimento ou transferência
// semData = true na página dos movimentos (lá a data já está no título do grupo)
function linhaDeMovimento(movimento, semData) {
  if (movimento.transferenciaId) {
    return linhaDeTransferencia(movimento, semData);
  }
  const carteira = procurarCarteira(movimento.carteiraId);
  const nomeCarteira = carteira ? carteira.nome : "Carteira apagada";

  const linha = criar("li", "movimento");
  linha.dataset.id = movimento.id;

  const info = criar("div", "movimento-info");
  info.appendChild(criar("p", "movimento-titulo", movimento.titulo));
  info.appendChild(criar("p", "movimento-detalhe", semData ? nomeCarteira : nomeCarteira + " · " + dataCurta(movimento.data)));

  const classeValor = movimento.valor < 0 ? "movimento-valor saida" : "movimento-valor entrada";

  linha.appendChild(info);
  linha.appendChild(criar("p", classeValor, eurosComSinal(movimento.valor)));
  return linha;
}

// Movimentos já vistos: um movimento novo entra com uma pequena animação
let movimentosVistos = null;

function desenharInicio() {
  // 1. Saldo total
  contarSaldo(saldoTotal());

  // 2. Cartões: lembra-se do cartão que estava à frente, apaga os antigos
  //    e cria um por carteira, com o "Nova carteira" no fim
  let indiceGuardado = 0;
  const inicioVisivel = !document.getElementById("ecra-inicio").classList.contains("escondido");
  if (cartoes.length > 0 && inicioVisivel) {
    indiceGuardado = cartaoMaisProximo();
  }
  carrossel.textContent = "";
  for (let i = 0; i < dados.carteiras.length; i++) {
    carrossel.appendChild(criarCartao(dados.carteiras[i]));
  }

  const botaoNova = criar("button", "cartao cartao-novo");
  botaoNova.id = "botao-nova-carteira";
  botaoNova.type = "button";
  botaoNova.appendChild(criar("span", "mais", "+"));
  botaoNova.appendChild(criar("span", "", "Nova carteira"));
  carrossel.appendChild(botaoNova);

  // Os cartões são novos: atualiza a lista
  cartoes = carrossel.querySelectorAll(".cartao");

  // Volta ao cartão que estava à frente (ou ao primeiro) e põe-lhe o destaque
  indiceGuardado = Math.min(indiceGuardado, cartoes.length - 1);
  carrossel.scrollLeft = 0;
  if (indiceGuardado > 0) {
    carrossel.scrollLeft = posicaoDoCartao(indiceGuardado);
  }
  atualizarDestaque();

  // 3. Movimentos: do mais recente para o mais antigo
  const ordenados = movimentosOrdenados();

  listaMovimentos.textContent = "";

  if (ordenados.length === 0) {
    listaMovimentos.appendChild(criar("li", "movimento movimento-vazio", "Ainda não tens movimentos"));
  }

  const primeiraVez = movimentosVistos === null;
  const vistosAntes = movimentosVistos || {};
  movimentosVistos = {};

  for (let i = 0; i < ordenados.length; i++) {
    const movimento = ordenados[i];
    movimentosVistos[movimento.id] = true;
    const linha = linhaDeMovimento(movimento, false);
    if (!primeiraVez && !vistosAntes[movimento.id]) {
      linha.classList.add("movimento-novo");
    }
    listaMovimentos.appendChild(linha);
  }
}

// =========================================================
// ECRÃ DAS ASSINATURAS
// =========================================================

const listaAssinaturas = document.getElementById("lista-assinaturas");

// Quantos dias faltam até uma data (0 = hoje, 1 = amanhã, negativo = já passou)
function diasAte(data) {
  const umDia = 24 * 60 * 60 * 1000;                  // milissegundos num dia
  const alvo = new Date(data + "T00:00:00");
  const agora = new Date(hoje() + "T00:00:00");
  return Math.round((alvo - agora) / umDia);
}

function desenharAssinaturas() {
  // 1. Total de todas as renovações
  let total = 0;
  for (let i = 0; i < dados.assinaturas.length; i++) {
    total = total + dados.assinaturas[i].precoRenovacao;
  }
  document.getElementById("total-assinaturas").textContent = euros(total);

  // 2. Ordem: primeiro as que já renovaram (precisam de nova data), depois pela data mais próxima
  const ordenadas = dados.assinaturas.slice();
  ordenadas.sort(function (a, b) {
    if (a.renovada !== b.renovada) {
      return a.renovada ? -1 : 1;
    }
    return a.dataExpiracao < b.dataExpiracao ? -1 : 1;
  });

  listaAssinaturas.textContent = "";

  if (ordenadas.length === 0) {
    listaAssinaturas.appendChild(criar("li", "movimento movimento-vazio", "Ainda não tens assinaturas"));
  }

  for (let i = 0; i < ordenadas.length; i++) {
    const assinatura = ordenadas[i];
    const nomeCarteira = nomePagamento(assinatura);

    const linha = criar("li", "movimento");
    linha.dataset.id = assinatura.id;

    // Lado esquerdo: título e detalhe
    const info = criar("div", "movimento-info");
    info.appendChild(criar("p", "movimento-titulo", assinatura.titulo));

    // Lado direito: preço da renovação e dias que faltam
    const direita = criar("div", "assinatura-direita");
    direita.appendChild(criar("p", "assinatura-preco", euros(assinatura.precoRenovacao)));

    if (assinatura.renovada) {
      info.appendChild(criar("p", "movimento-detalhe aviso", "Renovada · indica a nova data"));
      direita.appendChild(criar("p", "assinatura-dias", "Toca para editar"));
    } else {
      let detalhe = nomeCarteira + " · " + dataCurta(assinatura.dataExpiracao);
      if (assinatura.precoAgora === 0) {
        detalhe = "Grátis · " + detalhe;
      }
      info.appendChild(criar("p", "movimento-detalhe", detalhe));

      const dias = diasAte(assinatura.dataExpiracao);
      let textoDias = "Faltam " + dias + " dias";
      if (dias === 0) {
        textoDias = "Renova hoje";
      } else if (dias === 1) {
        textoDias = "Renova amanhã";
      }
      // Falta uma semana ou menos: fica a vermelho
      const classeDias = dias <= 7 ? "assinatura-dias urgente" : "assinatura-dias";
      direita.appendChild(criar("p", classeDias, textoDias));
    }

    linha.appendChild(info);
    linha.appendChild(direita);
    listaAssinaturas.appendChild(linha);
  }
}

// =========================================================
// ECRÃ DAS TRANSFERÊNCIAS
// Uma transferência = 2 movimentos com o mesmo "transferenciaId":
// uma saída na carteira de origem e uma entrada na de destino.
// O saldo total não muda: o dinheiro só muda de sítio.
// Aparecem aqui e também nos movimentos recentes do Início (uma linha por transferência).
// "Outro" = fora da app: a parte desse lado fica com carteiraId null e não conta em nenhum saldo
// (ex.: Mealheiro → Outro = o dinheiro sai do Mealheiro e vai para a mão de um amigo).
// =========================================================

const listaTransferencias = document.getElementById("lista-transferencias");
const folhaTransferencia = document.getElementById("folha-transferencia");
const folhaTransfDetalhe = document.getElementById("folha-transf-detalhe");
const transfDe = document.getElementById("transf-de");
const transfPara = document.getElementById("transf-para");
const transfValor = document.getElementById("transf-valor");
const transfTitulo = document.getElementById("transf-titulo");
const transfDescricao = document.getElementById("transf-descricao");
const transfErro = document.getElementById("transf-erro");

let transferenciaAberta = null;    // { saida, entrada } da transferência que está aberta
let transferenciaAEditar = null;   // null = estamos a criar uma nova

// Devolve as duas partes de uma transferência: { saida, entrada }
function partesDaTransferencia(idTransferencia) {
  let saida = null;
  let entrada = null;
  for (let i = 0; i < dados.movimentos.length; i++) {
    const m = dados.movimentos[i];
    if (m.transferenciaId === idTransferencia) {
      if (m.valor < 0) {
        saida = m;
      } else {
        entrada = m;
      }
    }
  }
  return { saida: saida, entrada: entrada };
}

function nomeDaCarteira(id) {
  if (!id) {
    return "Outro";   // fora da app (ex.: a mão de um amigo)
  }
  const carteira = procurarCarteira(id);
  return carteira ? carteira.nome : "Carteira apagada";
}

function desenharTransferencias() {
  // Só a parte da SAÍDA de cada transferência (a entrada é o par dela)
  const saidas = dados.movimentos.filter(function (m) {
    return m.transferenciaId && m.valor < 0;
  });
  saidas.sort(function (a, b) {
    if (a.data !== b.data) {
      return a.data < b.data ? 1 : -1;
    }
    return b.id - a.id;
  });

  // Topo: total transferido no mês atual ("2026-11" = os 7 primeiros caracteres da data)
  const mesAtual = hoje().slice(0, 7);
  let totalMes = 0;
  for (let i = 0; i < saidas.length; i++) {
    if (saidas[i].data.slice(0, 7) === mesAtual) {
      totalMes = totalMes - saidas[i].valor;
    }
  }
  document.getElementById("total-transferencias").textContent = euros(totalMes);

  listaTransferencias.textContent = "";
  if (saidas.length === 0) {
    listaTransferencias.appendChild(criar("li", "movimento movimento-vazio", "Ainda não fizeste transferências"));
  }

  for (let i = 0; i < saidas.length; i++) {
    const partes = partesDaTransferencia(saidas[i].transferenciaId);
    const deNome = nomeDaCarteira(partes.saida.carteiraId);
    const paraNome = partes.entrada ? nomeDaCarteira(partes.entrada.carteiraId) : "?";

    const linha = criar("li", "movimento");
    linha.dataset.transferencia = saidas[i].transferenciaId;

    const info = criar("div", "movimento-info");
    info.appendChild(criar("p", "movimento-titulo", partes.saida.titulo));
    info.appendChild(criar("p", "movimento-detalhe", deNome + " → " + paraNome + " · " + dataCurta(partes.saida.data)));

    linha.appendChild(info);
    linha.appendChild(criar("p", "movimento-valor", euros(-partes.saida.valor)));
    listaTransferencias.appendChild(linha);
  }
}

// --- Folha "Nova / Editar transferência" ---

// Lista De / Para: as carteiras e, no fim, "Outro" (fora da app: não mexe em nenhum cartão)
function preencherCarteiras(lista) {
  lista.textContent = "";
  for (let i = 0; i < dados.carteiras.length; i++) {
    const opcao = criar("option", "", dados.carteiras[i].nome);
    opcao.value = dados.carteiras[i].id;
    lista.appendChild(opcao);
  }
  const outro = criar("option", "", "Outro");
  outro.value = "0";
  lista.appendChild(outro);
}

// Sem partes = criar nova; com partes ({ saida, entrada }) = editar
function abrirTransferencia(partes) {
  preencherCarteiras(transfDe);
  preencherCarteiras(transfPara);
  transfErro.textContent = "";
  transferenciaAEditar = partes || null;

  if (transferenciaAEditar) {
    document.getElementById("transf-folha-titulo").textContent = "Editar transferência";
    transfDe.value = partes.saida.carteiraId ? partes.saida.carteiraId : "0";
    transfPara.value = partes.entrada.carteiraId ? partes.entrada.carteiraId : "0";
    transfValor.value = centimosParaCampo(-partes.saida.valor);
    transfTitulo.value = partes.saida.titulo;
    transfDescricao.value = partes.saida.descricao;
  } else {
    document.getElementById("transf-folha-titulo").textContent = "Nova transferência";
    // Por defeito: De = 1.ª carteira, Para = 2.ª (ou "Outro", se só houver uma)
    if (dados.carteiras.length > 0) {
      transfDe.value = dados.carteiras[0].id;
      transfPara.value = dados.carteiras.length > 1 ? dados.carteiras[1].id : "0";
    }
    transfValor.value = "";
    transfTitulo.value = "";
    transfDescricao.value = "";
  }

  abrirFundo();
  folhaTransferencia.classList.remove("escondido");
}

document.getElementById("botao-nova-transferencia").addEventListener("click", function () {
  abrirTransferencia(null);
});

folhaTransferencia.addEventListener("submit", function (evento) {
  evento.preventDefault();

  const valor = lerEuros(transfValor.value);
  const deId = Number(transfDe.value) || null;     // null = "Outro"
  const paraId = Number(transfPara.value) || null;
  const titulo = transfTitulo.value.trim() || "Transferência";   // sem título, fica "Transferência"
  const descricao = transfDescricao.value.trim();

  if (dados.carteiras.length === 0) {
    transfErro.textContent = "Cria primeiro uma carteira.";
    return;
  }
  if (deId === paraId) {
    // Também apanha "Outro → Outro", que não mexeria em nada
    transfErro.textContent = "Escolhe De e Para diferentes.";
    return;
  }
  if (valor === null || valor === 0) {
    transfErro.textContent = "Escreve um valor maior que zero (ex.: 20,00).";
    return;
  }

  if (transferenciaAEditar) {
    // Editar: muda as duas partes ao mesmo tempo. A data fica a original
    const saida = transferenciaAEditar.saida;
    const entrada = transferenciaAEditar.entrada;
    saida.carteiraId = deId;
    saida.valor = -valor;
    saida.titulo = titulo;
    saida.descricao = descricao;
    entrada.carteiraId = paraId;
    entrada.valor = valor;
    entrada.titulo = titulo;
    entrada.descricao = descricao;
  } else {
    // Criar: uma saída na origem e uma entrada no destino, com o mesmo transferenciaId
    const idTransferencia = novoId();
    const dataDeHoje = hoje();
    dados.movimentos.push({
      id: novoId(), titulo: titulo, descricao: descricao, valor: -valor,
      carteiraId: deId, data: dataDeHoje, transferenciaId: idTransferencia
    });
    dados.movimentos.push({
      id: novoId(), titulo: titulo, descricao: descricao, valor: valor,
      carteiraId: paraId, data: dataDeHoje, transferenciaId: idTransferencia
    });
  }

  guardarDados();
  desenharTudo();
  fecharFolha();
});

// --- Folha "Detalhe da transferência" ---

function abrirDetalheTransferencia(idTransferencia) {
  const partes = partesDaTransferencia(idTransferencia);
  if (!partes.saida || !partes.entrada) {
    return;
  }
  transferenciaAberta = partes;

  document.getElementById("tdet-valor").textContent = euros(-partes.saida.valor);
  document.getElementById("tdet-titulo").textContent = partes.saida.titulo;
  document.getElementById("tdet-de").textContent = nomeDaCarteira(partes.saida.carteiraId);
  document.getElementById("tdet-para").textContent = nomeDaCarteira(partes.entrada.carteiraId);
  document.getElementById("tdet-data").textContent = dataLonga(partes.saida.data);
  document.getElementById("tdet-descricao").textContent = partes.saida.descricao || "—";

  abrirFundo();
  folhaTransfDetalhe.classList.remove("escondido");
}

listaTransferencias.addEventListener("click", function (evento) {
  const linha = evento.target.closest("li[data-transferencia]");
  if (linha) {
    abrirDetalheTransferencia(Number(linha.dataset.transferencia));
  }
});

document.getElementById("botao-editar-transferencia").addEventListener("click", function () {
  const partes = transferenciaAberta;
  fecharFolha();
  abrirTransferencia(partes);
});

document.getElementById("botao-apagar-transferencia").addEventListener("click", function () {
  const partes = transferenciaAberta;
  confirmar(
    "Apagar transferência?",
    "O dinheiro volta para \"" + nomeDaCarteira(partes.saida.carteiraId) + "\". Isto não pode ser desfeito.",
    function () {
      // Saem as duas partes: o dinheiro volta ao sítio de onde saiu
      dados.movimentos = dados.movimentos.filter(function (m) {
        return m.transferenciaId !== partes.saida.transferenciaId;
      });
      guardarDados();
      desenharTudo();
      fecharFolha();
    }
  );
});

// =========================================================
// ECRÃ DOS OBJETIVOS
// Cada objetivo: { id, nome, alvo, guardadoFora }
// O dinheiro de um objetivo vem de dois sítios:
// - de um cartão: cria um movimento (saída) com "objetivoId" -> aparece nos movimentos recentes
// - de fora das carteiras: só soma ao "guardadoFora" do objetivo, não mexe em nenhum cartão
// Juntado = guardadoFora + tudo o que saiu dos cartões para este objetivo
// =========================================================

const listaObjetivos = document.getElementById("lista-objetivos");
const grafico = document.getElementById("grafico");
const folhaObjetivo = document.getElementById("folha-objetivo");
const objNome = document.getElementById("obj-nome");
const objAlvo = document.getElementById("obj-alvo");
const objAdicionar = document.getElementById("obj-adicionar");
const objOrigem = document.getElementById("obj-origem");
const objErro = document.getElementById("obj-erro");
const botaoApagarObjetivo = document.getElementById("botao-apagar-objetivo");

let objetivoAEditar = null;

// Quanto já está juntado para um objetivo
function progressoDoObjetivo(objetivo) {
  let total = objetivo.guardadoFora;
  for (let i = 0; i < dados.movimentos.length; i++) {
    if (dados.movimentos[i].objetivoId === objetivo.id) {
      total = total - dados.movimentos[i].valor;   // a saída é negativa, por isso "menos" soma
    }
  }
  return Math.max(0, total);
}

// =========================================================
// RESUMO DO MÊS: quanto entrou, quanto saiu e o balanço
// (transferências entre carteiras não contam: o dinheiro só mudou de sítio;
//  as de/para "Outro" contam, porque o dinheiro entrou ou saiu de verdade)
// =========================================================

function desenharGrafico() {
  const mesAtual = hoje().slice(0, 7);   // "2026-11"
  let entrou = 0;
  let saiu = 0;
  for (let i = 0; i < dados.movimentos.length; i++) {
    const m = dados.movimentos[i];
    if (m.data.slice(0, 7) !== mesAtual) {
      continue;
    }
    if (m.transferenciaId) {
      // Entre duas carteiras: o dinheiro só mudou de sítio, não conta.
      // Com "Outro" de um dos lados: conta a parte que mexe numa carteira
      const partes = partesDaTransferencia(m.transferenciaId);
      const entreCarteiras = partes.saida && partes.entrada && partes.saida.carteiraId && partes.entrada.carteiraId;
      if (entreCarteiras || !m.carteiraId) {
        continue;
      }
    }
    if (m.valor > 0) {
      entrou = entrou + m.valor;
    } else {
      saiu = saiu - m.valor;
    }
  }
  const balanco = entrou - saiu;

  document.getElementById("resumo-mes-nome").textContent =
    MESES_LONGOS[Number(mesAtual.slice(5, 7)) - 1].charAt(0).toUpperCase() +
    MESES_LONGOS[Number(mesAtual.slice(5, 7)) - 1].slice(1);

  // A barra maior ocupa 100%; a outra fica proporcional
  const maior = Math.max(1, entrou, saiu);

  // Cria uma linha "Nome ...... valor" com uma barra por baixo
  function linhaComBarra(nome, valor, classe) {
    const linha = criar("div", "resumo-linha");
    const topo = criar("div", "resumo-topo");
    topo.appendChild(criar("span", "", nome));
    topo.appendChild(criar("span", "resumo-valor " + classe, euros(valor)));
    const barra = criar("div", "resumo-barra");
    const cheio = criar("div", "resumo-cheio " + classe);
    cheio.style.width = (valor / maior * 100) + "%";
    barra.appendChild(cheio);
    linha.appendChild(topo);
    linha.appendChild(barra);
    return linha;
  }

  grafico.textContent = "";
  grafico.appendChild(linhaComBarra("Entrou", entrou, "entrada"));
  grafico.appendChild(linhaComBarra("Saiu", saiu, "saida"));

  // Balanço: o que sobrou (verde) ou o que faltou (vermelho)
  const total = criar("div", "resumo-total");
  total.appendChild(criar("span", "", "Balanço"));
  total.appendChild(criar("span", balanco < 0 ? "resumo-valor saida" : "resumo-valor entrada", eurosComSinal(balanco)));
  grafico.appendChild(total);
}

function desenharObjetivos() {
  desenharGrafico();

  // Topo: soma do que já está juntado em todos os objetivos
  let total = 0;
  for (let i = 0; i < dados.objetivos.length; i++) {
    total = total + Math.min(progressoDoObjetivo(dados.objetivos[i]), dados.objetivos[i].alvo);
  }
  document.getElementById("total-objetivos").textContent = euros(total);

  listaObjetivos.textContent = "";
  if (dados.objetivos.length === 0) {
    listaObjetivos.appendChild(criar("li", "movimento movimento-vazio", "Ainda não tens objetivos"));
  }

  for (let i = 0; i < dados.objetivos.length; i++) {
    const objetivo = dados.objetivos[i];
    const progresso = progressoDoObjetivo(objetivo);
    const percentagem = Math.min(100, Math.floor(progresso / objetivo.alvo * 100));
    const concluido = progresso >= objetivo.alvo;

    const linha = criar("li", concluido ? "movimento objetivo concluido" : "movimento objetivo");
    linha.dataset.id = objetivo.id;

    // 1. Anel de progresso (como os anéis de atividade do iPhone).
    //    O anel é um círculo com raio 18; o seu perímetro é 2 × π × 18 ≈ 113,1.
    //    "stroke-dashoffset" esconde a parte que falta: 0 = anel cheio, 113,1 = anel vazio
    const perimetro = 2 * Math.PI * 18;
    const escondido = perimetro * (1 - percentagem / 100);
    const conteudoAnel = concluido
      ? '<svg class="anel-visto" viewBox="0 0 24 24"><path d="M6 12.5l4 4L18 8"></path></svg>'
      : percentagem + "%";
    const anel = criar("div", "anel");
    anel.innerHTML =
      '<svg class="anel-circulos" viewBox="0 0 42 42" aria-hidden="true">' +
      '<circle class="anel-fundo" cx="21" cy="21" r="18"></circle>' +
      '<circle class="anel-cheio" cx="21" cy="21" r="18" stroke-dasharray="' + perimetro +
      '" stroke-dashoffset="' + escondido + '"></circle>' +
      '</svg>' +
      '<span class="anel-texto">' + conteudoAnel + '</span>';

    // 2. Nome e valores
    const info = criar("div", "movimento-info");
    info.appendChild(criar("p", "movimento-titulo", objetivo.nome));
    info.appendChild(criar("p", "movimento-detalhe", euros(progresso) + " de " + euros(objetivo.alvo)));

    // 3. À direita: "Atingido" ou quanto falta (em duas linhas)
    const direita = criar("div", "obj-direita");
    if (concluido) {
      direita.appendChild(criar("p", "obj-atingido", "Atingido"));
    } else {
      direita.appendChild(criar("p", "", "Faltam"));
      direita.appendChild(criar("p", "", euros(objetivo.alvo - progresso)));
    }

    linha.appendChild(anel);
    linha.appendChild(info);
    linha.appendChild(direita);
    listaObjetivos.appendChild(linha);
  }
}

// --- Folha "Novo / Editar objetivo" ---

function abrirObjetivo(objetivo) {
  // Lista "De onde vem": primeiro "Sem carteira" (dinheiro que não vem de nenhum cartão), depois as carteiras
  objOrigem.textContent = "";
  const fora = criar("option", "", "Sem carteira");
  fora.value = "0";
  objOrigem.appendChild(fora);
  for (let i = 0; i < dados.carteiras.length; i++) {
    const opcao = criar("option", "", dados.carteiras[i].nome);
    opcao.value = dados.carteiras[i].id;
    objOrigem.appendChild(opcao);
  }
  objOrigem.value = "0";
  objAdicionar.value = "";
  objErro.textContent = "";
  objetivoAEditar = objetivo || null;

  if (objetivoAEditar) {
    document.getElementById("obj-folha-titulo").textContent = "Editar objetivo";
    document.getElementById("obj-resumo").textContent =
      "Já juntaste " + euros(progressoDoObjetivo(objetivo)) + " de " + euros(objetivo.alvo);
    objNome.value = objetivo.nome;
    objAlvo.value = centimosParaCampo(objetivo.alvo);
    botaoApagarObjetivo.classList.remove("escondido");
  } else {
    document.getElementById("obj-folha-titulo").textContent = "Novo objetivo";
    document.getElementById("obj-resumo").textContent = "Ainda não juntaste nada";
    objNome.value = "";
    objAlvo.value = "";
    botaoApagarObjetivo.classList.add("escondido");
  }

  abrirFundo();
  folhaObjetivo.classList.remove("escondido");
}

document.getElementById("botao-novo-objetivo").addEventListener("click", function () {
  abrirObjetivo(null);
});

listaObjetivos.addEventListener("click", function (evento) {
  const linha = evento.target.closest("li[data-id]");
  if (!linha) {
    return;
  }
  const id = Number(linha.dataset.id);
  for (let i = 0; i < dados.objetivos.length; i++) {
    if (dados.objetivos[i].id === id) {
      abrirObjetivo(dados.objetivos[i]);
    }
  }
});

folhaObjetivo.addEventListener("submit", function (evento) {
  evento.preventDefault();

  const nome = objNome.value.trim();
  const alvo = lerEuros(objAlvo.value);
  const adicionar = lerEuros(objAdicionar.value);   // vazio = 0 = não adiciona nada
  const origemId = Number(objOrigem.value);         // 0 = fora das carteiras

  if (nome === "") {
    objErro.textContent = "Escreve o nome do objetivo.";
    return;
  }
  if (alvo === null || alvo === 0) {
    objErro.textContent = "Escreve quanto queres juntar (ex.: 100,00).";
    return;
  }
  if (adicionar === null) {
    objErro.textContent = "O valor a adicionar tem de ser um número.";
    return;
  }

  // 1. Cria ou atualiza o objetivo
  let objetivo = objetivoAEditar;
  if (objetivo) {
    objetivo.nome = nome;
    objetivo.alvo = alvo;
  } else {
    objetivo = { id: novoId(), nome: nome, alvo: alvo, guardadoFora: 0 };
    dados.objetivos.push(objetivo);
  }

  // 2. Se escreveu um valor, junta o dinheiro ao objetivo
  if (adicionar > 0) {
    if (origemId === 0) {
      // Fora das carteiras: só soma ao objetivo
      objetivo.guardadoFora = objetivo.guardadoFora + adicionar;
    } else {
      // De um cartão: sai desse cartão e aparece nos movimentos recentes
      dados.movimentos.push({
        id: novoId(),
        titulo: "Objetivo: " + nome,
        descricao: "Dinheiro guardado para o objetivo",
        valor: -adicionar,
        carteiraId: origemId,
        data: hoje(),
        objetivoId: objetivo.id
      });
    }
  }

  guardarDados();
  desenharTudo();
  fecharFolha();
});

botaoApagarObjetivo.addEventListener("click", function () {
  const objetivo = objetivoAEditar;
  confirmar(
    "Apagar objetivo?",
    "O objetivo \"" + objetivo.nome + "\" vai ser apagado. O dinheiro que saiu dos cartões para ele não volta (os movimentos ficam).",
    function () {
      dados.objetivos = dados.objetivos.filter(function (o) {
        return o.id !== objetivo.id;
      });
      // Os movimentos ficam, mas deixam de estar ligados ao objetivo apagado
      for (let i = 0; i < dados.movimentos.length; i++) {
        if (dados.movimentos[i].objetivoId === objetivo.id) {
          delete dados.movimentos[i].objetivoId;
        }
      }
      guardarDados();
      desenharTudo();
      fecharFolha();
    }
  );
});

// =========================================================
// DEFINIÇÕES: TÍTULOS RÁPIDOS
// Lista de títulos que se usam muitas vezes (ex.: "Passe do autocarro").
// No "Novo movimento", a seta do campo Título mostra esta lista.
// =========================================================

const listaTitulos = document.getElementById("lista-titulos");
const folhaTitulo = document.getElementById("folha-titulo");
const titTexto = document.getElementById("tit-texto");
const titErro = document.getElementById("tit-erro");

function desenharDefinicoes() {
  // Números do cartão de identidade (as transferências contam como 1 movimento cada)
  const numMovimentos = dados.movimentos.filter(function (m) {
    return !m.transferenciaId || m.valor < 0;
  }).length;
  document.getElementById("def-num-carteiras").textContent = dados.carteiras.length;
  document.getElementById("def-num-movimentos").textContent = numMovimentos;
  document.getElementById("def-num-assinaturas").textContent = dados.assinaturas.length;

  // Entradas fixas e "última cópia"
  desenharEntradasFixas();
  document.getElementById("def-copia-quando").textContent =
    dados.ultimaCopia ? dataCurta(dados.ultimaCopia) : "Nunca";

  // Atalhos: número à direita e a lista
  const total = dados.titulosRapidos.length;
  document.getElementById("def-atalhos-total").textContent = total;

  listaTitulos.textContent = "";
  if (total === 0) {
    listaTitulos.appendChild(criar("li", "def-vazia", "Ainda não tens atalhos"));
  }
  for (let i = 0; i < total; i++) {
    const linha = criar("li", "");
    linha.dataset.indice = i;
    linha.appendChild(criar("span", "", dados.titulosRapidos[i]));
    linha.appendChild(criar("span", "titulo-remover", "Remover"));
    listaTitulos.appendChild(linha);
  }
}

// --- Entradas fixas (definições) ---
const listaEntradasFixas = document.getElementById("lista-entradas-fixas");
const folhaEntradaFixa = document.getElementById("folha-entrada-fixa");
const efTitulo = document.getElementById("ef-titulo");
const efValor = document.getElementById("ef-valor");
const efDia = document.getElementById("ef-dia");
const efCarteira = document.getElementById("ef-carteira");
const efErro = document.getElementById("ef-erro");
const botaoApagarEntradaFixa = document.getElementById("botao-apagar-entrada-fixa");
let entradaFixaAEditar = null;

function desenharEntradasFixas() {
  document.getElementById("def-entradas-total").textContent = dados.entradasFixas.length;
  listaEntradasFixas.textContent = "";
  if (dados.entradasFixas.length === 0) {
    listaEntradasFixas.appendChild(criar("li", "def-vazia", "Ainda não tens entradas fixas"));
  }
  for (let i = 0; i < dados.entradasFixas.length; i++) {
    const e = dados.entradasFixas[i];
    const linha = criar("li", "ef-linha");
    linha.dataset.id = e.id;
    const texto = criar("span", "ef-texto");
    texto.appendChild(criar("span", "", e.titulo));
    texto.appendChild(criar("small", "", textoDoDia(e.dia) + " · " + nomeDaCarteira(e.carteiraId)));
    linha.appendChild(texto);
    linha.appendChild(criar("span", "ef-valor", "+" + euros(e.valor)));
    listaEntradasFixas.appendChild(linha);
  }
}

// O dia guarda-se como número. O 31 quer dizer "Último dia":
// a app nunca passa do último dia do mês (ver dataDaEntrada), por isso o 31 cai
// a 31 em janeiro, a 28 ou 29 em fevereiro (conforme o ano), a 30 em abril...
const ULTIMO_DIA = 31;
const efDiaEscrever = document.getElementById("ef-dia-escrever");
const efDiaLista = document.getElementById("ef-dia-lista");

function textoDoDia(dia) {
  if (dia === 1) {
    return "Primeiro dia";
  }
  return dia === ULTIMO_DIA ? "Último dia" : "Dia " + dia;
}

// Põe um dia no campo (0 = vazio)
function escolherDia(dia) {
  efDia.value = dia === 0 ? "" : dia;
  if (dia === 0) {
    efDiaEscrever.value = "";
  } else if (dia === ULTIMO_DIA) {
    efDiaEscrever.value = "Último dia";
  } else if (dia === 1) {
    efDiaEscrever.value = "Primeiro dia";
  } else {
    efDiaEscrever.value = dia;
  }
}

// Escrever à mão: só ficam algarismos (se estava "Primeiro/Último dia", passa a ficar só o número escrito)
efDiaEscrever.addEventListener("input", function () {
  const numeros = efDiaEscrever.value.replace(/[^0-9]/g, "").slice(0, 2);
  efDiaEscrever.value = numeros;
  efDia.value = numeros;
});

// Seta: abre ou fecha a lista ("Primeiro dia" e "Último dia")
document.getElementById("ef-dia-seta").addEventListener("click", function () {
  efDiaLista.classList.toggle("escondido");
});

document.getElementById("ef-primeiro-dia").addEventListener("click", function () {
  escolherDia(1);   // o primeiro dia é sempre o dia 1
  efDiaLista.classList.add("escondido");
});

document.getElementById("ef-ultimo-dia").addEventListener("click", function () {
  escolherDia(ULTIMO_DIA);
  efDiaLista.classList.add("escondido");
});

// Tocar noutro sítio da folha fecha a lista
document.getElementById("folha-entrada-fixa").addEventListener("click", function (evento) {
  if (!evento.target.closest(".campo-com-lista")) {
    efDiaLista.classList.add("escondido");
  }
});

function abrirEntradaFixa(entrada) {
  efCarteira.textContent = "";
  for (let i = 0; i < dados.carteiras.length; i++) {
    const opcao = criar("option", "", dados.carteiras[i].nome);
    opcao.value = dados.carteiras[i].id;
    efCarteira.appendChild(opcao);
  }
  efErro.textContent = "";
  efDiaLista.classList.add("escondido");
  entradaFixaAEditar = entrada || null;
  if (entradaFixaAEditar) {
    document.getElementById("ef-folha-titulo").textContent = "Editar entrada fixa";
    efTitulo.value = entrada.titulo;
    efValor.value = centimosParaCampo(entrada.valor);
    escolherDia(entrada.dia);
    efCarteira.value = entrada.carteiraId;
    botaoApagarEntradaFixa.classList.remove("escondido");
  } else {
    document.getElementById("ef-folha-titulo").textContent = "Nova entrada fixa";
    efTitulo.value = "";
    efValor.value = "";
    escolherDia(0);
    botaoApagarEntradaFixa.classList.add("escondido");
  }
  abrirFundo();
  folhaEntradaFixa.classList.remove("escondido");
}

document.getElementById("botao-nova-entrada-fixa").addEventListener("click", function () {
  abrirEntradaFixa(null);
});

listaEntradasFixas.addEventListener("click", function (evento) {
  const linha = evento.target.closest("li[data-id]");
  if (!linha) {
    return;
  }
  const id = Number(linha.dataset.id);
  for (let i = 0; i < dados.entradasFixas.length; i++) {
    if (dados.entradasFixas[i].id === id) {
      abrirEntradaFixa(dados.entradasFixas[i]);
    }
  }
});

folhaEntradaFixa.addEventListener("submit", function (evento) {
  evento.preventDefault();
  const titulo = efTitulo.value.trim();
  const valor = lerEuros(efValor.value);
  const dia = Number(efDia.value);

  if (dados.carteiras.length === 0) {
    efErro.textContent = "Cria primeiro uma carteira.";
    return;
  }
  if (titulo === "") {
    efErro.textContent = "Escreve o título.";
    return;
  }
  if (valor === null || valor === 0) {
    efErro.textContent = "Escreve um valor maior que zero.";
    return;
  }
  // Aceita 1 a 30 escritos à mão, ou 31 ("Último dia")
  if (!(dia >= 1 && dia <= 30) && dia !== ULTIMO_DIA) {
    efErro.textContent = "Escreve um dia de 1 a 30 ou escolhe \"Último dia\".";
    return;
  }

  if (entradaFixaAEditar) {
    entradaFixaAEditar.titulo = titulo;
    entradaFixaAEditar.valor = valor;
    entradaFixaAEditar.dia = dia;
    entradaFixaAEditar.carteiraId = Number(efCarteira.value);
  } else {
    // Se o dia deste mês já chegou, a primeira entrada é só no mês que vem
    const agora = new Date();
    const anoAtual = agora.getFullYear();
    const mesAtual = agora.getMonth() + 1;
    const nova = { id: novoId(), titulo: titulo, valor: valor, dia: dia, carteiraId: Number(efCarteira.value) };
    const jaPassou = dataDaEntrada(nova, anoAtual, mesAtual) <= hoje();
    const anterior = new Date(anoAtual, mesAtual - 2, 1);   // mês anterior
    nova.ultimoMes = jaPassou
      ? anoAtual + "-" + String(mesAtual).padStart(2, "0")
      : anterior.getFullYear() + "-" + String(anterior.getMonth() + 1).padStart(2, "0");
    dados.entradasFixas.push(nova);
  }

  guardarDados();
  desenharTudo();
  fecharFolha();
});

botaoApagarEntradaFixa.addEventListener("click", function () {
  const entrada = entradaFixaAEditar;
  confirmar("Apagar entrada fixa?",
    "\"" + entrada.titulo + "\" deixa de ser criada todos os meses. As que já entraram ficam.",
    function () {
      dados.entradasFixas = dados.entradasFixas.filter(function (e) {
        return e.id !== entrada.id;
      });
      guardarDados();
      desenharTudo();
      fecharFolha();
    });
});

// --- Cópia de segurança (definições) ---
// Exportar: guarda TODOS os dados num ficheiro .json.
// No iPhone abre a folha de partilha (podes guardar nos Ficheiros / iCloud); no PC descarrega o ficheiro
document.getElementById("botao-exportar").addEventListener("click", async function () {
  const nomeFicheiro = "carteira-copia-" + hoje() + ".json";
  const texto = JSON.stringify(dados, null, 2);
  const ficheiro = new File([texto], nomeFicheiro, { type: "application/json" });

  try {
    if (navigator.canShare && navigator.canShare({ files: [ficheiro] })) {
      await navigator.share({ files: [ficheiro], title: "Cópia da Carteira" });
    } else {
      const ligacao = document.createElement("a");
      ligacao.href = URL.createObjectURL(ficheiro);
      ligacao.download = nomeFicheiro;
      document.body.appendChild(ligacao);
      ligacao.click();
      ligacao.remove();
    }
    dados.ultimaCopia = hoje();
    guardarDados();
    desenharTudo();
  } catch (erro) {
    // A pessoa fechou a folha de partilha: não faz nada
  }
});

// Importar: escolhe o ficheiro, confirma e substitui os dados atuais
const ficheiroImportar = document.getElementById("ficheiro-importar");
document.getElementById("botao-importar").addEventListener("click", function () {
  ficheiroImportar.value = "";
  ficheiroImportar.click();
});

ficheiroImportar.addEventListener("change", function () {
  const ficheiro = ficheiroImportar.files[0];
  if (!ficheiro) {
    return;
  }
  const leitor = new FileReader();
  leitor.onload = function () {
    let lidos = null;
    try {
      lidos = JSON.parse(leitor.result);
    } catch (erro) {
      lidos = null;
    }
    // Confirma que é mesmo uma cópia desta app
    if (!lidos || !Array.isArray(lidos.carteiras) || !Array.isArray(lidos.movimentos) || !Array.isArray(lidos.assinaturas)) {
      document.getElementById("def-copia-quando").textContent = "Ficheiro inválido";
      return;
    }
    confirmar("Importar cópia?",
      "Os dados atuais vão ser substituídos pelos da cópia (" + lidos.carteiras.length + " carteiras, " +
      lidos.movimentos.length + " movimentos).",
      function () {
        dados = prepararDados(lidos);
        movimentosVistos = null;              // os movimentos importados não "entram" com animação
        processarAssinaturas();
        processarEntradasFixas();
        guardarDados();
        desenharTudo();
        mostrarEcra("ecra-inicio");
      });
  };
  leitor.readAsText(ficheiro);
});

// Esconder valores: liga/desliga na definição ou tocando no saldo do Início
const botaoEsconder = document.getElementById("botao-esconder");

function mostrarEstadoEsconder() {
  botaoEsconder.setAttribute("aria-checked", valoresEscondidos ? "true" : "false");
  document.documentElement.classList.toggle("valores-escondidos", valoresEscondidos);
}

function alternarEsconder() {
  valoresEscondidos = !valoresEscondidos;
  localStorage.setItem("carteira-esconder", valoresEscondidos ? "1" : "0");
  mostrarEstadoEsconder();
  desenharTudo();
}

botaoEsconder.addEventListener("click", alternarEsconder);
document.getElementById("saldo").addEventListener("click", alternarEsconder);
mostrarEstadoEsconder();

// Abrir / fechar cada opção das definições (só uma aberta de cada vez)
const gruposDefinicoes = document.querySelectorAll(".def-grupo");
for (let i = 0; i < gruposDefinicoes.length; i++) {
  const grupo = gruposDefinicoes[i];
  grupo.querySelector(".def-linha").addEventListener("click", function () {
    const vaiAbrir = !grupo.classList.contains("aberto");
    for (let k = 0; k < gruposDefinicoes.length; k++) {
      gruposDefinicoes[k].classList.remove("aberto");
      gruposDefinicoes[k].querySelector(".def-conteudo").classList.add("escondido");
    }
    if (vaiAbrir) {
      grupo.classList.add("aberto");
      grupo.querySelector(".def-conteudo").classList.remove("escondido");
    }
  });
}

// Apagar todos os dados: volta tudo ao início (pede confirmação)
document.getElementById("botao-apagar-tudo").addEventListener("click", function () {
  confirmar(
    "Apagar todos os dados?",
    "Saem todas as carteiras, movimentos, assinaturas, objetivos e atalhos. Isto não pode ser desfeito.",
    function () {
      dados = dadosIniciais();
      guardarDados();
      desenharTudo();
      mostrarEcra("ecra-inicio");
    }
  );
});

// --- Lista dos títulos rápidos no "Novo movimento" ---
const movSeta = document.getElementById("mov-seta");
const movListaRapida = document.getElementById("mov-lista-rapida");

function fecharListaRapida() {
  movListaRapida.classList.add("escondido");
  movSeta.classList.remove("aberta");
}

// Cria os botões da lista (um por título rápido)
function preencherTitulosRapidos() {
  fecharListaRapida();
  movListaRapida.textContent = "";
  if (dados.titulosRapidos.length === 0) {
    const vazio = criar("button", "lista-vazia", "Cria atalhos nas Definições");
    vazio.type = "button";
    vazio.addEventListener("click", fecharListaRapida);
    movListaRapida.appendChild(vazio);
  }
  for (let i = 0; i < dados.titulosRapidos.length; i++) {
    const botao = criar("button", "", dados.titulosRapidos[i]);
    botao.type = "button";
    botao.addEventListener("click", function () {
      movTitulo.value = dados.titulosRapidos[i];   // escreve o título escolhido no campo
      fecharListaRapida();
    });
    movListaRapida.appendChild(botao);
  }
}

// Tocar na seta abre ou fecha a lista
movSeta.addEventListener("click", function () {
  const estaAberta = !movListaRapida.classList.contains("escondido");
  if (estaAberta) {
    fecharListaRapida();
  } else {
    movListaRapida.classList.remove("escondido");
    movSeta.classList.add("aberta");
  }
});

// Tocar em qualquer outro sítio da folha fecha a lista
document.getElementById("folha-movimento").addEventListener("click", function (evento) {
  if (!evento.target.closest(".campo-com-lista")) {
    fecharListaRapida();
  }
});

document.getElementById("botao-novo-titulo").addEventListener("click", function () {
  titTexto.value = "";
  titErro.textContent = "";
  abrirFundo();
  folhaTitulo.classList.remove("escondido");
});

folhaTitulo.addEventListener("submit", function (evento) {
  evento.preventDefault();
  const texto = titTexto.value.trim();
  if (texto === "") {
    titErro.textContent = "Escreve o título.";
    return;
  }
  if (dados.titulosRapidos.indexOf(texto) !== -1) {
    titErro.textContent = "Esse atalho já existe.";
    return;
  }
  dados.titulosRapidos.push(texto);
  guardarDados();
  desenharTudo();
  fecharFolha();
});

// Tocar num título da lista pergunta se o queres remover
listaTitulos.addEventListener("click", function (evento) {
  const linha = evento.target.closest("li[data-indice]");
  if (!linha) {
    return;
  }
  const indice = Number(linha.dataset.indice);
  const texto = dados.titulosRapidos[indice];
  confirmar("Remover atalho?", "\"" + texto + "\" deixa de aparecer nos atalhos.", function () {
    dados.titulosRapidos.splice(indice, 1);   // tira 1 elemento na posição "indice"
    guardarDados();
    desenharTudo();
  });
});

// Desenha todos os ecrãs
function desenharTudo() {
  desenharInicio();
  desenharAssinaturas();
  desenharTransferencias();
  desenharObjetivos();
  desenharDefinicoes();
  encaixarNumeros();
  // Se a página dos movimentos estiver aberta (ex.: editou um movimento lá), atualiza-a
  if (!document.getElementById("pagina-movimentos").classList.contains("escondido")) {
    desenharTodos();
  }
}


// =========================================================
// FOLHA "ASSINATURA" (criar e editar)
// =========================================================

const folha = document.getElementById("folha-assinatura");
const folhaFundo = document.getElementById("folha-fundo");
const campoTitulo = document.getElementById("campo-titulo");
const campoPrecoAgora = document.getElementById("campo-preco-agora");
const campoPrecoRenovacao = document.getElementById("campo-preco-renovacao");
const campoData = document.getElementById("campo-data");
const campoCarteira = document.getElementById("campo-carteira");
const folhaErro = document.getElementById("folha-erro");
const botaoApagar = document.getElementById("botao-apagar-assinatura");
const botaoCalendario = document.getElementById("botao-calendario");

let assinaturaAEditar = null;   // null = estamos a criar uma nova

// Texto escrito pela pessoa -> cêntimos. "10,99" -> 1099. Devolve null se não for um número válido
function lerEuros(texto) {
  let limpo = texto.replace(/€|\s/g, "");              // tira o € e os espaços ("1 250,50")
  if (limpo.indexOf(",") !== -1) {
    // Com vírgula, os pontos são separadores de milhares: "1.250,50" -> "1250.50"
    limpo = limpo.replace(/\./g, "").replace(",", ".");
  }
  if (limpo === "") {
    return 0;
  }
  const numero = Number(limpo);
  if (isNaN(numero) || numero < 0 || numero > 99999999.99) {
    return null;                                        // não é número, é negativo ou é absurdo
  }
  return Math.round(numero * 100);
}

// Cêntimos -> texto para a caixa: 1099 -> "10,99"
function centimosParaCampo(centimos) {
  return (centimos / 100).toFixed(2).replace(".", ",");
}

// Abre a folha. Sem assinatura = criar nova; com assinatura = editar
function abrirFolha(assinatura) {
  // Preenche a lista "Pagar com" com as carteiras e, no fim, "Outro"
  // ("Outro" = um cartão que não está na app, ex.: MB NET com poucos cêntimos; nunca desconta nada)
  campoCarteira.textContent = "";
  for (let i = 0; i < dados.carteiras.length; i++) {
    const opcao = criar("option", "", dados.carteiras[i].nome);
    opcao.value = dados.carteiras[i].id;
    campoCarteira.appendChild(opcao);
  }
  const outro = criar("option", "", "Outro");
  outro.value = "0";
  campoCarteira.appendChild(outro);

  folhaErro.textContent = "";
  assinaturaAEditar = assinatura || null;

  if (assinaturaAEditar) {
    document.getElementById("ass-folha-titulo").textContent = "Editar assinatura";
    campoTitulo.value = assinatura.titulo;
    campoPrecoAgora.value = centimosParaCampo(assinatura.precoAgora);
    campoPrecoRenovacao.value = centimosParaCampo(assinatura.precoRenovacao);
    campoData.value = assinatura.renovada ? "" : assinatura.dataExpiracao;   // se já renovou, pede a data nova
    campoCarteira.value = assinatura.carteiraId ? assinatura.carteiraId : "0";
    botaoApagar.classList.remove("escondido");
    // O lembrete só faz sentido se a assinatura tiver uma data à espera
    botaoCalendario.classList.toggle("escondido", assinatura.renovada);
  } else {
    document.getElementById("ass-folha-titulo").textContent = "Nova assinatura";
    campoTitulo.value = "";
    campoPrecoAgora.value = "";
    campoPrecoRenovacao.value = "";
    campoData.value = "";
    // "Pagar com": escolhe a carteira chamada "Cartão", se existir
    for (let i = 0; i < dados.carteiras.length; i++) {
      if (dados.carteiras[i].nome === "Cartão") {
        campoCarteira.value = dados.carteiras[i].id;
      }
    }
    botaoApagar.classList.add("escondido");
    botaoCalendario.classList.add("escondido");
  }

  sincronizarDatas();
  abrirFundo();
  folha.classList.remove("escondido");
}

// Fecha qualquer folha que esteja aberta (assinatura, novo movimento ou detalhe)
// Fechar com animação: a folha desce e o fundo desaparece; só no fim fica escondida
let tempoFecho = null;

function acabarFecho() {
  clearTimeout(tempoFecho);
  tempoFecho = null;
  const aFechar = document.querySelectorAll(".a-fechar");
  for (let i = 0; i < aFechar.length; i++) {
    aFechar[i].classList.remove("a-fechar");
    aFechar[i].classList.add("escondido");
  }
}

function fecharFolha() {
  fecharListas(null);
  const abertas = document.querySelectorAll(".folha:not(.escondido), #folha-fundo:not(.escondido)");
  for (let i = 0; i < abertas.length; i++) {
    abertas[i].classList.add("a-fechar");
  }
  clearTimeout(tempoFecho);
  tempoFecho = setTimeout(acabarFecho, 200);
}

// Chamado sempre ANTES de mostrar uma folha: se outra ainda estava a fechar,
// acaba já esse fecho (ex.: Detalhe → Editar) e mostra o fundo
function abrirFundo() {
  if (tempoFecho) {
    acabarFecho();
  }
  folhaFundo.classList.remove("escondido");
}

// Guardar
folha.addEventListener("submit", function (evento) {
  evento.preventDefault();   // não deixa o formulário recarregar a página

  const titulo = campoTitulo.value.trim();
  const precoAgora = lerEuros(campoPrecoAgora.value);
  const precoRenovacao = lerEuros(campoPrecoRenovacao.value);
  const data = campoData.value;                       // já vem no formato "2026-12-28"
  const carteiraId = Number(campoCarteira.value) || null;   // null = "Outro" (não desconta)

  // Verificações: se faltar alguma coisa, mostra o erro e não guarda
  if (titulo === "") {
    folhaErro.textContent = "Escreve o título.";
    return;
  }
  if (precoAgora === null || precoRenovacao === null) {
    folhaErro.textContent = "Os preços têm de ser números (ex.: 10,99).";
    return;
  }
  if (campoPrecoRenovacao.value.trim() === "") {
    folhaErro.textContent = "Escreve o preço na renovação.";
    return;
  }
  if (data === "") {
    folhaErro.textContent = "Escolhe a data de expiração.";
    return;
  }

  if (assinaturaAEditar) {
    // Se a data mudou, a assinatura volta a estar "à espera" de renovar
    if (data !== assinaturaAEditar.dataExpiracao || assinaturaAEditar.renovada) {
      assinaturaAEditar.renovada = false;
    }
    assinaturaAEditar.titulo = titulo;
    assinaturaAEditar.precoAgora = precoAgora;
    assinaturaAEditar.precoRenovacao = precoRenovacao;
    assinaturaAEditar.dataExpiracao = data;
    assinaturaAEditar.carteiraId = carteiraId;
    atualizarPagamentoInicial(assinaturaAEditar);
  } else {
    const nova = {
      id: novoId(),
      titulo: titulo,
      precoAgora: precoAgora,
      precoRenovacao: precoRenovacao,
      dataExpiracao: data,
      carteiraId: carteiraId,
      renovada: false
    };
    dados.assinaturas.push(nova);
    atualizarPagamentoInicial(nova);
  }

  processarAssinaturas();   // se a data já passou, cobra logo
  guardarDados();
  desenharTudo();
  fecharFolha();
});

// PAGAMENTO INICIAL ("Preço agora")
// Se o preço agora for maior que 0 €, esse valor sai logo da carteira e aparece nos movimentos.
// O movimento fica marcado com "pagamentoInicial", para a app o encontrar se a assinatura for editada.
function atualizarPagamentoInicial(assinatura) {
  // Procura o movimento do pagamento inicial desta assinatura (se já existir)
  let movimento = null;
  for (let i = 0; i < dados.movimentos.length; i++) {
    const m = dados.movimentos[i];
    if (m.assinaturaId === assinatura.id && m.pagamentoInicial) {
      movimento = m;
    }
  }

  // Com "Outro", o pagamento inicial também não desconta de nenhum cartão
  if (assinatura.precoAgora > 0 && assinatura.carteiraId) {
    if (movimento) {
      // Já existia: atualiza o valor, o título e a carteira (a data fica a original)
      movimento.titulo = assinatura.titulo;
      movimento.valor = -assinatura.precoAgora;
      movimento.carteiraId = assinatura.carteiraId;
    } else {
      // Não existia: cria-o com a data de hoje
      dados.movimentos.push({
        id: novoId(),
        titulo: assinatura.titulo,
        descricao: "Pagamento da assinatura",
        valor: -assinatura.precoAgora,
        carteiraId: assinatura.carteiraId,
        data: hoje(),
        assinaturaId: assinatura.id,
        pagamentoInicial: true
      });
    }
  } else if (movimento) {
    // O preço agora passou para 0 €: o pagamento sai dos movimentos e o dinheiro volta
    dados.movimentos = dados.movimentos.filter(function (m) {
      return m !== movimento;
    });
  }
}

// Apagar (só ao editar)
botaoApagar.addEventListener("click", function () {
  const assinatura = assinaturaAEditar;
  confirmar(
    "Apagar assinatura?",
    "A assinatura \"" + assinatura.titulo + "\" vai ser apagada. Os movimentos que já foram cobrados ficam.",
    function () {
      dados.assinaturas = dados.assinaturas.filter(function (a) {
        return a.id !== assinatura.id;
      });
      guardarDados();
      desenharTudo();
      fecharFolha();
    }
  );
});

// =========================================================
// LEMBRETE NO CALENDÁRIO (ficheiro .ics)
// O .ics é um formato de texto que todos os calendários entendem.
// O iPhone, ao abrir o ficheiro, oferece "Adicionar ao Calendário".
// Quem depois avisa é o próprio iPhone, mesmo com a app fechada.
// =========================================================

// Nos textos do .ics, as vírgulas, pontos e vírgulas e barras têm de levar "\" antes
function textoIcs(texto) {
  return texto.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

// "2026-12-01" -> "20261201" (formato de data do .ics)
function dataIcs(data) {
  return data.split("-").join("");
}

// Dia seguinte a uma data "AAAA-MM-DD", no formato do .ics
function diaSeguinteIcs(data) {
  const dia = new Date(data + "T12:00:00");
  dia.setDate(dia.getDate() + 1);
  const ano = dia.getFullYear();
  const mes = String(dia.getMonth() + 1).padStart(2, "0");
  const d = String(dia.getDate()).padStart(2, "0");
  return ano + mes + d;
}

function criarLembrete(assinatura) {
  const nomeCarteira = nomePagamento(assinatura);
  const preco = euros(assinatura.precoRenovacao);
  const titulo = assinatura.titulo + " renova (" + preco + ")";
  const descricao = "Se não cancelares, são cobrados " + preco + " (" + nomeCarteira + ").";
  const agora = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  // Evento de dia inteiro, no dia da renovação, com 2 avisos:
  // 2 dias antes às 9h (-1 dia e 15 horas antes da meia-noite) e na véspera às 9h (-15 horas)
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Carteira//PT",
    "BEGIN:VEVENT",
    "UID:assinatura-" + assinatura.id + "-" + dataIcs(assinatura.dataExpiracao) + "@carteira",
    "DTSTAMP:" + agora,
    "DTSTART;VALUE=DATE:" + dataIcs(assinatura.dataExpiracao),
    "DTEND;VALUE=DATE:" + diaSeguinteIcs(assinatura.dataExpiracao),
    "SUMMARY:" + textoIcs(titulo),
    "DESCRIPTION:" + textoIcs(descricao),
    "BEGIN:VALARM",
    "TRIGGER:-P1DT15H",
    "ACTION:DISPLAY",
    "DESCRIPTION:" + textoIcs(assinatura.titulo + " renova daqui a 2 dias"),
    "END:VALARM",
    "BEGIN:VALARM",
    "TRIGGER:-PT15H",
    "ACTION:DISPLAY",
    "DESCRIPTION:" + textoIcs(assinatura.titulo + " renova amanhã"),
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  const texto = linhas.join("\r\n");                  // o .ics usa esta quebra de linha

  // Cria uma ligação invisível para o ficheiro e "clica" nela
  const ligacao = document.createElement("a");
  ligacao.href = "data:text/calendar;charset=utf-8," + encodeURIComponent(texto);
  ligacao.download = assinatura.titulo + ".ics";
  document.body.appendChild(ligacao);
  ligacao.click();
  ligacao.remove();
}

botaoCalendario.addEventListener("click", function () {
  if (assinaturaAEditar) {
    criarLembrete(assinaturaAEditar);
  }
});

// =========================================================
// AVISO DE CONFIRMAÇÃO
// confirmar("Título", "Texto", função) mostra o aviso;
// a função só corre se a pessoa tocar em "Apagar"
// =========================================================

const aviso = document.getElementById("aviso");
const avisoFundo = document.getElementById("aviso-fundo");
let acaoDoAviso = null;   // o que fazer se a pessoa confirmar

function confirmar(titulo, texto, aoConfirmar) {
  document.getElementById("aviso-titulo").textContent = titulo;
  document.getElementById("aviso-texto").textContent = texto;
  acaoDoAviso = aoConfirmar;
  clearTimeout(tempoAviso);
  avisoFundo.classList.remove("a-sair");
  aviso.classList.remove("a-sair");
  avisoFundo.classList.remove("escondido");
  aviso.classList.remove("escondido");
}

let tempoAviso = null;

function fecharAviso() {
  avisoFundo.classList.add("a-sair");
  aviso.classList.add("a-sair");
  acaoDoAviso = null;
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(function () {
    avisoFundo.classList.remove("a-sair");
    aviso.classList.remove("a-sair");
    avisoFundo.classList.add("escondido");
    aviso.classList.add("escondido");
  }, 180);
}

document.getElementById("aviso-cancelar").addEventListener("click", fecharAviso);
avisoFundo.addEventListener("click", fecharAviso);
document.getElementById("aviso-confirmar").addEventListener("click", function () {
  const acao = acaoDoAviso;
  fecharAviso();
  if (acao) {
    acao();
  }
});

// Botões com a classe "botao-fechar-folha" (se houver) fecham a folha
const botoesFechar = document.querySelectorAll(".botao-fechar-folha");
for (let i = 0; i < botoesFechar.length; i++) {
  botoesFechar[i].addEventListener("click", fecharFolha);
}
folhaFundo.addEventListener("click", fecharFolha);   // tocar fora da folha também fecha
document.getElementById("botao-nova-assinatura").addEventListener("click", function () {
  abrirFolha(null);
});

// Tocar numa assinatura da lista abre-a para editar
listaAssinaturas.addEventListener("click", function (evento) {
  const linha = evento.target.closest("li[data-id]");
  if (!linha) {
    return;
  }
  const id = Number(linha.dataset.id);
  for (let i = 0; i < dados.assinaturas.length; i++) {
    if (dados.assinaturas[i].id === id) {
      abrirFolha(dados.assinaturas[i]);
    }
  }
});


// =========================================================
// FOLHA "NOVO MOVIMENTO"
// =========================================================

const folhaMovimento = document.getElementById("folha-movimento");
const movTitulo = document.getElementById("mov-titulo");
const movDescricao = document.getElementById("mov-descricao");
const movValor = document.getElementById("mov-valor");
const movCarteira = document.getElementById("mov-carteira");
const movData = document.getElementById("mov-data");
const movErro = document.getElementById("mov-erro");
const segmentos = document.querySelectorAll(".segmento");

let tipoEscolhido = "saida";   // "saida" ou "entrada"
let movimentoAEditar = null;   // null = estamos a criar um novo

// Marca um dos dois botões (Saída / Entrada) como escolhido
function escolherTipo(tipo) {
  tipoEscolhido = tipo;
  for (let i = 0; i < segmentos.length; i++) {
    segmentos[i].classList.toggle("escolhido", segmentos[i].dataset.tipo === tipo);
  }
}

for (let i = 0; i < segmentos.length; i++) {
  segmentos[i].addEventListener("click", function () {
    escolherTipo(segmentos[i].dataset.tipo);
  });
}

// Sem movimento = criar novo; com movimento = editar esse movimento
function abrirNovoMovimento(movimento) {
  // Lista de carteiras
  movCarteira.textContent = "";
  for (let i = 0; i < dados.carteiras.length; i++) {
    const opcao = criar("option", "", dados.carteiras[i].nome);
    opcao.value = dados.carteiras[i].id;
    movCarteira.appendChild(opcao);
  }

  // Se estiver um cartão em destaque no carrossel, essa carteira já vem escolhida
  const cartaoDestaque = carrossel.querySelector(".cartao.em-destaque");
  if (cartaoDestaque && cartaoDestaque.dataset.id) {
    movCarteira.value = cartaoDestaque.dataset.id;
  }

  movErro.textContent = "";
  movimentoAEditar = movimento || null;
  preencherTitulosRapidos();

  if (movimentoAEditar) {
    // Editar: campos preenchidos com o que já lá estava
    document.getElementById("mov-folha-titulo").textContent = "Editar movimento";
    escolherTipo(movimento.valor < 0 ? "saida" : "entrada");
    movTitulo.value = movimento.titulo;
    movDescricao.value = movimento.descricao;
    movValor.value = centimosParaCampo(Math.abs(movimento.valor));   // mostra sempre positivo
    movCarteira.value = movimento.carteiraId;
    document.getElementById("mov-campo-data").classList.add("escondido");   // a data não se mexe
  } else {
    // Criar: campos limpos, Saída escolhida e a data de hoje
    document.getElementById("mov-folha-titulo").textContent = "Novo movimento";
    escolherTipo("saida");
    movTitulo.value = "";
    movDescricao.value = "";
    movValor.value = "";
    movData.value = hoje();
    document.getElementById("mov-campo-data").classList.remove("escondido");
  }

  sincronizarDatas();
  abrirFundo();
  folhaMovimento.classList.remove("escondido");
}

document.getElementById("botao-novo-movimento").addEventListener("click", function () {
  abrirNovoMovimento(null);
});

folhaMovimento.addEventListener("submit", function (evento) {
  evento.preventDefault();

  const titulo = movTitulo.value.trim();
  const valor = lerEuros(movValor.value);

  if (dados.carteiras.length === 0) {
    movErro.textContent = "Cria primeiro uma carteira.";
    return;
  }
  if (titulo === "") {
    movErro.textContent = "Escreve o título.";
    return;
  }
  if (valor === null || valor === 0) {
    movErro.textContent = "Escreve um valor maior que zero (ex.: 2,50).";
    return;
  }
  if (!movimentoAEditar && movData.value === "") {
    movErro.textContent = "Escolhe a data.";
    return;
  }

  // O sinal: a pessoa escreve sempre positivo; se for saída, fica negativo
  const valorComSinal = tipoEscolhido === "saida" ? -valor : valor;

  if (movimentoAEditar) {
    // Muda só o título, a descrição, o valor e a carteira. A DATA FICA A ORIGINAL.
    // O saldo atualiza-se sozinho, porque é calculado a partir dos movimentos
    movimentoAEditar.titulo = titulo;
    movimentoAEditar.descricao = movDescricao.value.trim();
    movimentoAEditar.valor = valorComSinal;
    movimentoAEditar.carteiraId = Number(movCarteira.value);

    guardarDados();
    desenharTudo();
    fecharFolha();
    return;
  }

  dados.movimentos.push({
    id: novoId(),
    titulo: titulo,
    descricao: movDescricao.value.trim(),
    valor: valorComSinal,
    carteiraId: Number(movCarteira.value),
    data: movData.value
  });

  guardarDados();
  desenharTudo();
  fecharFolha();
});


// =========================================================
// FOLHA "DETALHE DO MOVIMENTO" + ANULAR
// Anular apaga o movimento. Como o saldo é sempre calculado a partir
// dos movimentos, o dinheiro "volta" sozinho, como se nunca tivesse acontecido.
// =========================================================

const folhaDetalhe = document.getElementById("folha-detalhe");
let movimentoAberto = null;

function abrirDetalhe(movimento) {
  movimentoAberto = movimento;
  const carteira = procurarCarteira(movimento.carteiraId);
  const nomeCarteira = carteira ? carteira.nome : "Carteira apagada";

  document.getElementById("det-titulo").textContent = movimento.titulo;
  document.getElementById("det-carteira").textContent = nomeCarteira;
  document.getElementById("det-data").textContent = dataLonga(movimento.data);

  const valor = document.getElementById("det-valor");
  valor.textContent = eurosComSinal(movimento.valor);
  valor.className = movimento.valor < 0 ? "detalhe-valor saida" : "detalhe-valor entrada";

  // Sem descrição, mostra um traço (a linha existe sempre, para a folha não mudar de tamanho)
  document.getElementById("det-descricao").textContent = movimento.descricao || "—";

  // Uma transferência não se edita (só se anula), porque são 2 movimentos ligados
  document.getElementById("botao-editar-movimento").classList.toggle("escondido", !!movimento.transferenciaId);

  abrirFundo();
  folhaDetalhe.classList.remove("escondido");
}

// Tocar numa linha da lista de movimentos abre o detalhe
function tocarNaLinha(evento) {
  // Transferência: abre o detalhe da transferência (com Editar e Apagar)
  const linhaTransferencia = evento.target.closest("li[data-transferencia]");
  if (linhaTransferencia) {
    abrirDetalheTransferencia(Number(linhaTransferencia.dataset.transferencia));
    return;
  }
  const linha = evento.target.closest("li[data-id]");
  if (!linha) {
    return;
  }
  const id = Number(linha.dataset.id);
  for (let i = 0; i < dados.movimentos.length; i++) {
    if (dados.movimentos[i].id === id) {
      abrirDetalhe(dados.movimentos[i]);
    }
  }
}

listaMovimentos.addEventListener("click", tocarNaLinha);

// Editar: fecha o detalhe e abre a folha do movimento já preenchida
document.getElementById("botao-editar-movimento").addEventListener("click", function () {
  if (!movimentoAberto) {
    return;
  }
  const movimento = movimentoAberto;
  fecharFolha();
  abrirNovoMovimento(movimento);
});

document.getElementById("botao-anular").addEventListener("click", function () {
  if (!movimentoAberto) {
    return;
  }
  const idAnular = movimentoAberto.id;
  const idTransferencia = movimentoAberto.transferenciaId;
  // Fica com todos os movimentos MENOS este.
  // Se for uma transferência, sai também o par dela (assim o dinheiro não desaparece nem aparece do nada)
  dados.movimentos = dados.movimentos.filter(function (m) {
    if (m.id === idAnular) {
      return false;
    }
    if (idTransferencia && m.transferenciaId === idTransferencia) {
      return false;
    }
    return true;
  });
  movimentoAberto = null;

  guardarDados();
  desenharTudo();
  fecharFolha();
});


// =========================================================
// FOLHA "EDITAR CARTEIRA" (abre ao TOCAR num cartão; arrastar não conta)
// =========================================================

// Os 10 estilos: "id" é o fim da classe CSS (cor-prata, cor-titanio...), "nome" é o que aparece
// 5 acabamentos de metal mate (do mais escuro ao mais claro) + 3 para brincar
const ESTILOS = [
  { id: "preto", nome: "Preto" },
  { id: "grafite", nome: "Grafite" },
  { id: "cinza", nome: "Aço" },
  { id: "prata", nome: "Prata" },
  { id: "branco", nome: "Branco" },
  // Estilos "para brincar"
  { id: "bordado", nome: "Bordado" },
  { id: "desportivo", nome: "Desportivo" },
  { id: "rasgado", nome: "Rasgado" },
  { id: "verde", nome: "Verde e ouro" },
  { id: "porto", nome: "Porto" },
  { id: "noturno", nome: "Noturno" },
  { id: "criacao", nome: "Criação" }
];

const folhaCarteira = document.getElementById("folha-carteira");
const cartNome = document.getElementById("cart-nome");
const cartSaldo = document.getElementById("cart-saldo");
const cartErro = document.getElementById("cart-erro");
const grelhaEstilos = document.getElementById("grelha-estilos");
const previaCarteira = document.getElementById("previa-carteira");
const botaoApagarCarteira = document.getElementById("botao-apagar-carteira");
const botaoDestaque = document.getElementById("botao-destaque-carteira");

// "Em destaque": a carteira que está em destaque é a PRIMEIRA da lista
// (é a que aparece ao abrir a app). O interruptor só muda ao Guardar
let destaqueEscolhido = false;

function mostrarDestaque() {
  botaoDestaque.setAttribute("aria-checked", destaqueEscolhido ? "true" : "false");
}

botaoDestaque.addEventListener("click", function () {
  destaqueEscolhido = !destaqueEscolhido;
  mostrarDestaque();
});

// Põe a carteira em 1.º lugar (destaque) ou tira-a de lá (passa para 2.º)
function aplicarDestaque(carteira, emDestaque) {
  const eraPrimeira = dados.carteiras[0] && dados.carteiras[0].id === carteira.id;
  if (emDestaque === eraPrimeira) {
    return false;                      // nada muda
  }
  dados.carteiras = dados.carteiras.filter(function (c) {
    return c.id !== carteira.id;
  });
  if (emDestaque) {
    dados.carteiras.unshift(carteira); // "unshift" põe no início da lista
  } else {
    dados.carteiras.splice(1, 0, carteira);   // fica logo a seguir à nova primeira
  }
  return true;
}

let carteiraAEditar = null;
let estiloEscolhido = "grafite";

// Saldo escrito pela pessoa -> cêntimos. Aceita negativo ("-20,50"). null = inválido
function lerSaldo(texto) {
  let limpo = texto.trim();                 // vírgulas e pontos são tratados pelo lerEuros
  let negativo = false;
  if (limpo.charAt(0) === "-") {
    negativo = true;
    limpo = limpo.slice(1);
  }
  const centimos = lerEuros(limpo);
  if (centimos === null) {
    return null;
  }
  return negativo ? -centimos : centimos;
}

// Desenha a pré-visualização com o que está escrito nos campos
function atualizarPrevia() {
  let saldo = lerSaldo(cartSaldo.value);
  if (saldo === null) {
    saldo = 0;
  }
  const nome = cartNome.value.trim() || "Sem nome";

  // Carteira "a fingir", só para desenhar: o saldoInicial é o saldo escrito, sem movimentos
  const cartao = criarCartao({ id: -1, nome: nome, cor: estiloEscolhido, saldoInicial: saldo });
  cartao.classList.add("cartao-previa");
  cartao.removeAttribute("data-id");
  previaCarteira.textContent = "";
  previaCarteira.appendChild(cartao);
  encaixarTexto(cartao.querySelector(".cartao-saldo"));
}

// Cria os 10 mini-cartões (uma vez só)
for (let i = 0; i < ESTILOS.length; i++) {
  const botao = criar("button", "estilo cor-" + ESTILOS[i].id);
  botao.type = "button";
  botao.dataset.estilo = ESTILOS[i].id;
  botao.setAttribute("aria-label", ESTILOS[i].nome);
  botao.addEventListener("click", function () {
    escolherEstilo(ESTILOS[i].id);
  });
  grelhaEstilos.appendChild(botao);
}

function escolherEstilo(id) {
  estiloEscolhido = id;
  const botoes = grelhaEstilos.querySelectorAll(".estilo");
  for (let i = 0; i < botoes.length; i++) {
    botoes[i].classList.toggle("escolhido", botoes[i].dataset.estilo === id);
  }
  for (let i = 0; i < ESTILOS.length; i++) {
    if (ESTILOS[i].id === id) {
      document.getElementById("estilo-nome").textContent = ESTILOS[i].nome;
    }
  }
  atualizarPrevia();
}

// Sem carteira = criar nova; com carteira = editar essa
function abrirCarteira(carteira) {
  carteiraAEditar = carteira || null;
  cartErro.textContent = "";

  if (carteiraAEditar) {
    document.getElementById("cart-folha-titulo").textContent = "Editar carteira";
    document.getElementById("cart-saldo-etiqueta").textContent = "Saldo atual";
    cartNome.value = carteira.nome;
    cartSaldo.value = centimosParaCampo(saldoDaCarteira(carteira));   // saldo ATUAL (já com os movimentos)
    escolherEstilo(carteira.cor);
    botaoApagarCarteira.classList.remove("escondido");
    destaqueEscolhido = dados.carteiras[0].id === carteira.id;
  } else {
    document.getElementById("cart-folha-titulo").textContent = "Nova carteira";
    document.getElementById("cart-saldo-etiqueta").textContent = "Saldo inicial";
    cartNome.value = "";
    cartSaldo.value = "";
    escolherEstilo("prata");
    botaoApagarCarteira.classList.add("escondido");
    destaqueEscolhido = dados.carteiras.length === 0;   // a primeira carteira já fica em destaque
  }

  mostrarDestaque();
  abrirFundo();
  folhaCarteira.classList.remove("escondido");
  encaixarNumeros();                     // a pré-visualização só agora tem tamanho para medir
}

// A pré-visualização acompanha o que se escreve
cartNome.addEventListener("input", atualizarPrevia);
cartSaldo.addEventListener("input", atualizarPrevia);

// Tocar num cartão abre a folha. Se foi um arrasto com o rato, o clique já foi travado mais abaixo
carrossel.addEventListener("click", function (evento) {
  // Botão "Nova carteira"
  if (evento.target.closest("#botao-nova-carteira")) {
    abrirCarteira(null);
    return;
  }

  // Cartão de uma carteira
  const cartao = evento.target.closest(".cartao[data-id]");
  if (!cartao) {
    return;
  }
  const carteira = procurarCarteira(Number(cartao.dataset.id));
  if (carteira) {
    abrirCarteira(carteira);
  }
});

folhaCarteira.addEventListener("submit", function (evento) {
  evento.preventDefault();

  const nome = cartNome.value.trim();
  const novoSaldo = lerSaldo(cartSaldo.value);

  if (nome === "") {
    cartErro.textContent = "Escreve o nome da carteira.";
    return;
  }
  if (novoSaldo === null) {
    cartErro.textContent = "O saldo tem de ser um número (ex.: 250,00).";
    return;
  }

  // Criar: o saldo escrito é o saldo inicial (vazio conta como 0 €)
  if (!carteiraAEditar) {
    const nova = {
      id: novoId(),
      nome: nome,
      cor: estiloEscolhido,
      saldoInicial: novoSaldo
    };
    dados.carteiras.push(nova);
    const mudouOrdem = destaqueEscolhido && aplicarDestaque(nova, true);
    guardarDados();
    desenharTudo();
    if (mudouOrdem) {
      carrossel.scrollLeft = 0;        // mostra logo a carteira em destaque
      atualizarDestaque();
    }
    fecharFolha();
    return;
  }

  // Editar: se o saldo ficou vazio, não mexe no saldo
  if (cartSaldo.value.trim() === "") {
    cartErro.textContent = "Escreve o saldo (ex.: 250,00).";
    return;
  }

  // O saldo é sempre "saldo inicial + movimentos". Para o saldo passar a ser o valor escrito,
  // muda-se o saldo inicial pela diferença. Os movimentos ficam todos como estavam.
  const diferenca = novoSaldo - saldoDaCarteira(carteiraAEditar);
  carteiraAEditar.saldoInicial = carteiraAEditar.saldoInicial + diferenca;
  carteiraAEditar.nome = nome;
  carteiraAEditar.cor = estiloEscolhido;
  const mudouOrdem = dados.carteiras.length > 1 && aplicarDestaque(carteiraAEditar, destaqueEscolhido);

  guardarDados();
  desenharTudo();
  if (mudouOrdem && destaqueEscolhido) {
    carrossel.scrollLeft = 0;          // mostra logo a carteira em destaque
    atualizarDestaque();
  }
  fecharFolha();
});


// Apagar carteira: sai a carteira e TUDO o que estava ligado a ela (movimentos e assinaturas)
botaoApagarCarteira.addEventListener("click", function () {
  const carteira = carteiraAEditar;
  if (!carteira) {
    return;
  }

  // Conta o que vai ser apagado, para o aviso dizer
  let numMovimentos = 0;
  for (let i = 0; i < dados.movimentos.length; i++) {
    if (dados.movimentos[i].carteiraId === carteira.id) {
      numMovimentos = numMovimentos + 1;
    }
  }
  let numAssinaturas = 0;
  for (let i = 0; i < dados.assinaturas.length; i++) {
    if (dados.assinaturas[i].carteiraId === carteira.id) {
      numAssinaturas = numAssinaturas + 1;
    }
  }

  const texto = "\"" + carteira.nome + "\" vai ser apagada, com " +
    numMovimentos + (numMovimentos === 1 ? " movimento" : " movimentos") + " e " +
    numAssinaturas + (numAssinaturas === 1 ? " assinatura" : " assinaturas") +
    ". Isto não pode ser desfeito.";

  confirmar("Apagar carteira?", texto, function () {
    // Fica com tudo MENOS o que pertence a esta carteira
    dados.carteiras = dados.carteiras.filter(function (c) {
      return c.id !== carteira.id;
    });
    // Partes de transferências desta carteira passam a "Outro" (a outra carteira fica certa).
    // Dinheiro que tinha ido desta carteira para um objetivo passa a contar como "de fora".
    for (let i = 0; i < dados.movimentos.length; i++) {
      const m = dados.movimentos[i];
      if (m.carteiraId !== carteira.id) {
        continue;
      }
      if (m.transferenciaId) {
        m.carteiraId = null;
      } else if (m.objetivoId) {
        for (let k = 0; k < dados.objetivos.length; k++) {
          if (dados.objetivos[k].id === m.objetivoId) {
            dados.objetivos[k].guardadoFora = dados.objetivos[k].guardadoFora - m.valor;
          }
        }
      }
    }
    dados.movimentos = dados.movimentos.filter(function (m) {
      if (m.transferenciaId) {
        // só sai se as DUAS partes ficaram "Outro" (já não mexe em carteira nenhuma)
        const p = partesDaTransferencia(m.transferenciaId);
        return !(p.saida && p.entrada && !p.saida.carteiraId && !p.entrada.carteiraId);
      }
      return m.carteiraId !== carteira.id;
    });
    dados.assinaturas = dados.assinaturas.filter(function (a) {
      return a.carteiraId !== carteira.id;
    });
    dados.entradasFixas = dados.entradasFixas.filter(function (e) {
      return e.carteiraId !== carteira.id;
    });
    guardarDados();
    desenharTudo();
    fecharFolha();
  });
});


// =========================================================
// BARRA DE NAVEGAÇÃO: trocar de ecrã
// =========================================================

const botoesNav = document.querySelectorAll(".nav-item");
const ecras = document.querySelectorAll(".ecra");

function mostrarEcra(idEcra) {
  // Mostra só o ecrã escolhido; se mudou de ecrã, o conteúdo entra suavemente
  for (let i = 0; i < ecras.length; i++) {
    const eEste = ecras[i].id === idEcra;
    const estavaEscondido = ecras[i].classList.contains("escondido");
    ecras[i].classList.toggle("escondido", !eEste);
    if (eEste && estavaEscondido) {
      ecras[i].classList.remove("ecra-entrar");
      void ecras[i].offsetWidth;                // obriga o browser a recomeçar a animação
      ecras[i].classList.add("ecra-entrar");
    }
  }
  // Acende só o botão desse ecrã
  for (let i = 0; i < botoesNav.length; i++) {
    botoesNav[i].classList.toggle("ativo", botoesNav[i].dataset.ecra === idEcra);
  }
  // Ao voltar ao Início, o carrossel precisa de recalcular o cartão em destaque
  if (idEcra === "ecra-inicio") {
    atualizarDestaque();
  }
  encaixarNumeros();     // os números deste ecrã só agora têm tamanho para medir
}

for (let i = 0; i < botoesNav.length; i++) {
  botoesNav[i].addEventListener("click", function () {
    mostrarEcra(botoesNav[i].dataset.ecra);
  });
}


// =========================================================
// PÁGINA "TODOS OS MOVIMENTOS" (com pesquisa)
// =========================================================

const paginaMovimentos = document.getElementById("pagina-movimentos");
const campoPesquisa = document.getElementById("pesquisa-movimentos");
const listaTodos = document.getElementById("lista-todos");

// Minúsculas e sem acentos: "Março" -> "marco" (assim "marco" também encontra "Março")
function normalizar(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Junta tudo o que se pode pesquisar num movimento num só texto
function textoDePesquisa(m) {
  const partes = m.data.split("-");                     // ["2026", "11", "28"]
  const dia = Number(partes[2]);
  const mes = partes[1];
  const valor = Math.abs(m.valor);
  const valorTexto = centimosParaCampo(valor);          // "2,50"

  let carteiras = nomeDaCarteira(m.carteiraId);
  if (m.transferenciaId) {
    const t = partesDaTransferencia(m.transferenciaId);
    carteiras = nomeDaCarteira(t.saida ? t.saida.carteiraId : null) + " " +
                nomeDaCarteira(t.entrada ? t.entrada.carteiraId : null) + " transferencia";
  }

  return normalizar([
    m.titulo,
    m.descricao || "",
    carteiras,
    dataCurta(m.data),                                  // "Hoje" / "28 nov"
    dia + " de " + MESES_LONGOS[Number(mes) - 1],       // "28 de novembro"
    MESES_LONGOS[Number(mes) - 1] + " " + partes[0],    // "novembro 2026"
    dia + "/" + Number(mes), partes[2] + "/" + mes,     // "28/11"
    partes[2] + "/" + mes + "/" + partes[0],            // "28/11/2026"
    m.data,                                             // "2026-11-28"
    valorTexto, valorTexto.replace(",", "."),           // "2,50" e "2.50"
    euros(valor)                                        // "2,50 €"
  ].join(" | "));
}

// Quanto um movimento mexe no dinheiro total (uma transferência entre carteiras = 0)
function efeitoNoTotal(m) {
  if (!m.transferenciaId) {
    return m.valor;
  }
  const t = partesDaTransferencia(m.transferenciaId);
  const deId = t.saida ? t.saida.carteiraId : null;
  const paraId = t.entrada ? t.entrada.carteiraId : null;
  if (!paraId) {
    return m.valor;                                     // foi para "Outro": saiu dinheiro
  }
  if (!deId) {
    return -m.valor;                                    // veio de "Outro": entrou dinheiro
  }
  return 0;
}

// Título de cada dia: "Hoje", "Ontem", "28 de novembro" (com o ano se não for este ano)
function tituloDoDia(data) {
  const relativa = dataRelativa(data);
  if (relativa !== "") {
    return relativa;
  }
  const partes = data.split("-");
  let texto = Number(partes[2]) + " de " + MESES_LONGOS[Number(partes[1]) - 1];
  if (partes[0] !== hoje().slice(0, 4)) {
    texto = texto + " de " + partes[0];
  }
  return texto;
}

function desenharTodos() {
  // Cada palavra escrita tem de aparecer no movimento ("bolt nov" = Bolt em novembro)
  const palavras = normalizar(campoPesquisa.value.trim()).split(/\s+/).filter(function (p) {
    return p !== "";
  });

  const encontrados = movimentosOrdenados().filter(function (m) {
    const texto = textoDePesquisa(m);
    for (let i = 0; i < palavras.length; i++) {
      if (texto.indexOf(palavras[i]) === -1) {
        return false;
      }
    }
    return true;
  });

  // Resumo: quantos e quanto somam
  let total = 0;
  for (let i = 0; i < encontrados.length; i++) {
    total = total + efeitoNoTotal(encontrados[i]);
  }
  document.getElementById("resumo-quantos").textContent =
    encontrados.length + (encontrados.length === 1 ? " movimento" : " movimentos");
  const resumoTotal = document.getElementById("resumo-total");
  resumoTotal.textContent = eurosComSinal(total);
  resumoTotal.className = total < 0 ? "saida" : (total > 0 ? "entrada" : "");

  // Lista: um grupo por dia
  listaTodos.textContent = "";
  if (encontrados.length === 0) {
    const vazio = palavras.length > 0 ? "Nenhum movimento encontrado" : "Ainda não tens movimentos";
    listaTodos.appendChild(criar("p", "pagina-vazia", vazio));
    return;
  }

  let grupo = null;
  let diaDoGrupo = "";
  for (let i = 0; i < encontrados.length; i++) {
    const m = encontrados[i];
    if (m.data !== diaDoGrupo) {
      diaDoGrupo = m.data;
      listaTodos.appendChild(criar("h3", "grupo-titulo", tituloDoDia(m.data)));
      grupo = criar("ul", "grupo-linhas");
      listaTodos.appendChild(grupo);
    }
    grupo.appendChild(linhaDeMovimento(m, true));
  }
}

function abrirPaginaMovimentos() {
  campoPesquisa.value = "";
  desenharTodos();
  paginaMovimentos.classList.remove("a-fechar", "escondido");
  listaTodos.scrollTop = 0;
}

function fecharPaginaMovimentos() {
  campoPesquisa.blur();                                 // esconde o teclado
  paginaMovimentos.classList.add("a-fechar");
  setTimeout(function () {
    paginaMovimentos.classList.remove("a-fechar");
    paginaMovimentos.classList.add("escondido");
  }, 250);
}

document.getElementById("botao-ver-todos").addEventListener("click", abrirPaginaMovimentos);
document.getElementById("pagina-voltar").addEventListener("click", fecharPaginaMovimentos);
campoPesquisa.addEventListener("input", desenharTodos);
listaTodos.addEventListener("click", tocarNaLinha);

// "Enter" (Pesquisar) no teclado só fecha o teclado
campoPesquisa.addEventListener("keydown", function (evento) {
  if (evento.key === "Enter") {
    campoPesquisa.blur();
  }
});

// Deslizar o dedo da borda esquerda para a direita volta atrás (como no iPhone)
let voltarInicioX = null;
paginaMovimentos.addEventListener("touchstart", function (evento) {
  const x = evento.touches[0].clientX;
  voltarInicioX = x < 28 ? x : null;
}, { passive: true });
paginaMovimentos.addEventListener("touchend", function (evento) {
  if (voltarInicioX !== null && evento.changedTouches[0].clientX - voltarInicioX > 80) {
    fecharPaginaMovimentos();
  }
  voltarInicioX = null;
});


// =========================================================
// LISTAS DE ESCOLHA DA APP (substituem as listas do sistema)
// Cada <select> fica escondido e serve só para guardar o valor.
// No lugar dele aparece uma caixa com o texto escolhido e uma seta;
// tocar abre a lista universal (.lista-rapida).
// =========================================================

const VISTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>';

// Abre a lista para baixo, ou para cima se não houver espaço dentro da folha
function posicionarLista(lista, caixa) {
  lista.classList.remove("para-cima");
  const limite = caixa.closest(".folha") || document.body;
  const fundo = limite.getBoundingClientRect().bottom;
  const espacoAbaixo = fundo - caixa.getBoundingClientRect().bottom;
  if (espacoAbaixo < lista.offsetHeight + 16) {
    lista.classList.add("para-cima");
  }
}

// Fecha todas as listas abertas (menos a que se indicar)
function fecharListas(excepto) {
  const listas = document.querySelectorAll(".lista-rapida");
  for (let i = 0; i < listas.length; i++) {
    if (listas[i] !== excepto) {
      listas[i].classList.add("escondido");
    }
  }
}

const descricaoValor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
const selects = document.querySelectorAll(".folha select");

for (let i = 0; i < selects.length; i++) {
  const select = selects[i];
  select.classList.add("escondido");

  // Caixa que se vê no lugar da lista do sistema
  const caixa = criar("div", "campo-data escolha");
  const texto = criar("span", "campo-data-texto", "");
  caixa.appendChild(texto);
  caixa.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"></path></svg>');
  const lista = criar("div", "lista-rapida escondido");
  caixa.appendChild(lista);
  select.insertAdjacentElement("afterend", caixa);

  // Mostra na caixa o texto da opção escolhida
  function atualizarTexto() {
    const opcao = select.options[select.selectedIndex];
    texto.textContent = opcao ? opcao.textContent : "—";
  }

  // Quando o código muda o valor (select.value = ...), o texto atualiza-se sozinho
  Object.defineProperty(select, "value", {
    get: function () { return descricaoValor.get.call(select); },
    set: function (novo) { descricaoValor.set.call(select, novo); atualizarTexto(); }
  });
  // Quando as opções são trocadas (ex.: nova carteira), também
  new MutationObserver(atualizarTexto).observe(select, { childList: true });

  // Tocar na caixa: cria os botões a partir das opções atuais e abre/fecha a lista
  caixa.addEventListener("click", function (evento) {
    // A caixa está dentro de um <label>: sem isto, o label reenviava o toque para o
    // select escondido, e esse 2.º toque fechava a lista logo a seguir
    evento.preventDefault();
    if (evento.target.closest(".lista-rapida")) {
      return;
    }
    const vaiAbrir = lista.classList.contains("escondido");
    fecharListas(lista);
    if (!vaiAbrir) {
      lista.classList.add("escondido");
      return;
    }
    lista.textContent = "";
    for (let k = 0; k < select.options.length; k++) {
      const opcao = select.options[k];
      const botao = criar("button", opcao.value === select.value ? "escolhida" : "");
      botao.type = "button";
      botao.appendChild(criar("span", "", opcao.textContent));
      if (opcao.value === select.value) {
        botao.insertAdjacentHTML("beforeend", VISTO);
      }
      botao.addEventListener("click", function () {
        select.value = opcao.value;
        select.dispatchEvent(new Event("change"));
        lista.classList.add("escondido");
      });
      lista.appendChild(botao);
    }
    lista.classList.remove("escondido");
    posicionarLista(lista, caixa);
  });

  atualizarTexto();
}

// Todas as outras listas da app (datas, dia do mês, atalhos) também escolhem a direção ao abrir
const caixasComLista = document.querySelectorAll(".campo-data[data-campo], .campo-com-lista");
for (let i = 0; i < caixasComLista.length; i++) {
  caixasComLista[i].addEventListener("click", function () {
    const lista = caixasComLista[i].querySelector(".lista-rapida");
    if (lista && !lista.classList.contains("escondido")) {
      posicionarLista(lista, caixasComLista[i]);
    }
  });
}

// Tocar fora de qualquer lista fecha-a
document.addEventListener("click", function (evento) {
  if (!evento.target.closest(".campo-data, .campo-com-lista")) {
    fecharListas(null);
  }
});


// Ao abrir a app: cobra as assinaturas em atraso, cria as entradas fixas do mês, guarda e desenha
processarAssinaturas();
processarEntradasFixas();
guardarDados();
desenharTudo();

// =========================================================
// iPhone (app instalada): corrige a altura do ecrã.
// Ao abrir, o iPhone dá uma altura mais pequena (sem a zona da hora) e
// tudo o que está preso em baixo (barra, folhas) aparecia mais acima.
// A altura real é a do ecrã do telemóvel (screen.height).
// =========================================================
function corrigirAlturaEcra() {
  const appInstalada = window.navigator.standalone === true;
  if (!appInstalada || dentroDaPrevisualizacao) {
    return;
  }
  // Altura real do ecrã do iPhone (ao alto = o lado maior)
  const alturaReal = Math.max(screen.width, screen.height);
  document.documentElement.style.setProperty("--altura-ecra", alturaReal + "px");
  document.documentElement.classList.add("app-ios");
}

corrigirAlturaEcra();

// A página em si NUNCA faz scroll (o iPhone ignora o "overflow: hidden").
// Um toque a arrastar só deixa mexer se estiver dentro de uma zona que faz scroll
// (lista de movimentos, carrossel, Definições, listas de opções...)
function podeDeslizar(elemento) {
  while (elemento && elemento !== document.body) {
    const estilo = getComputedStyle(elemento);
    const deslizaY = /(auto|scroll)/.test(estilo.overflowY) && elemento.scrollHeight > elemento.clientHeight + 1;
    const deslizaX = /(auto|scroll)/.test(estilo.overflowX) && elemento.scrollWidth > elemento.clientWidth + 1;
    if (deslizaY || deslizaX) {
      return true;
    }
    elemento = elemento.parentElement;
  }
  return false;
}

document.addEventListener("touchmove", function (evento) {
  if (evento.touches.length > 1 || !podeDeslizar(evento.target)) {
    evento.preventDefault();
  }
}, { passive: false });

// Se mesmo assim a página se mexer, volta logo ao topo
window.addEventListener("scroll", function () {
  if (window.scrollY !== 0) {
    window.scrollTo(0, 0);
  }
});

window.addEventListener("resize", corrigirAlturaEcra);
window.addEventListener("orientationchange", corrigirAlturaEcra);
document.addEventListener("visibilitychange", corrigirAlturaEcra);

// =========================================================
// SEM ZOOM: o iPhone ignora às vezes o "user-scalable=no", por isso
// também se cancela aqui o gesto de pinça (dois dedos)
// =========================================================
document.addEventListener("gesturestart", function (evento) {
  evento.preventDefault();
});
document.addEventListener("gesturechange", function (evento) {
  evento.preventDefault();
});

// =========================================================
// APP INSTALADA: funcionar sem internet + proteger os dados
// (só funciona com o site publicado em https; ao abrir o ficheiro no PC não faz nada)
// =========================================================
if ("serviceWorker" in navigator && location.protocol === "https:" && !dentroDaPrevisualizacao) {
  navigator.serviceWorker.register("sw.js");
}
// Pede ao iPhone para tratar os dados como importantes (não os apagar se faltar espaço)
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist();
}

// No iPhone a app fica "adormecida" em segundo plano. Quando volta a aparecer
// (ex.: no dia seguinte), corre outra vez as cobranças e redesenha as datas
let diaDesenhado = hoje();
document.addEventListener("visibilitychange", function () {
  if (document.visibilityState !== "visible") {
    return;
  }
  const antes = dados.movimentos.length;
  processarAssinaturas();
  processarEntradasFixas();
  if (diaDesenhado !== hoje() || dados.movimentos.length !== antes) {
    diaDesenhado = hoje();
    desenharTudo();
  }
});


// =========================================================
// CARROSSEL DE CARTEIRAS
// 1) Destaque: o cartão que está à frente fica normal, os outros ficam pequenos e apagados
// 2) Arrastar com o rato (no iPhone o dedo já desliza sozinho, graças ao CSS)
// =========================================================



// Devolve a posição (0, 1, 2...) do cartão que está mais perto do sítio de destaque
function cartaoMaisProximo() {
  // O sítio de destaque é o início do carrossel + 20px (o espaço da margem)
  const inicio = carrossel.getBoundingClientRect().left + 20;
  let melhor = 0;
  let menorDistancia = Infinity;

  for (let i = 0; i < cartoes.length; i++) {
    const distancia = Math.abs(cartoes[i].getBoundingClientRect().left - inicio);
    if (distancia < menorDistancia) {
      menorDistancia = distancia;
      melhor = i;
    }
  }
  return melhor;
}

// Põe a classe "em-destaque" só no cartão que está à frente
// e dá a cada cartão o tamanho certo para a posição em que está AGORA
function atualizarDestaque() {
  const indice = cartaoMaisProximo();
  const inicio = carrossel.getBoundingClientRect().left + 20;
  for (let i = 0; i < cartoes.length; i++) {
    cartoes[i].classList.toggle("em-destaque", i === indice);
    // offsetWidth não conta com o "scale"; a borda esquerda também não muda com ele
    // (os cartões encolhem presos à esquerda), por isso os valores não "tremem"
    const passo = cartoes[i].offsetWidth + 14;                     // largura + espaço entre cartões
    const esquerda = cartoes[i].getBoundingClientRect().left;
    const distancia = Math.min(Math.abs(esquerda - inicio) / passo, 1);
    cartoes[i].style.setProperty("--perto", (1 - distancia).toFixed(3));
  }
}

// Devolve a posição de scroll em que o cartão número "indice" fica em destaque
// (os cartões encolhem presos à esquerda, por isso a borda esquerda é sempre a certa)
function posicaoDoCartao(indice) {
  const inicio = carrossel.getBoundingClientRect().left + 20;
  const distancia = cartoes[indice].getBoundingClientRect().left - inicio;
  return carrossel.scrollLeft + distancia;
}

// Desliza o carrossel (com animação suave) até ao cartão número "indice"
function irParaCartao(indice) {
  carrossel.scrollTo({ left: posicaoDoCartao(indice), behavior: "smooth" });
}

// Sempre que o carrossel se mexe, atualiza o destaque
carrossel.addEventListener("scroll", atualizarDestaque);
atualizarDestaque();   // e logo ao abrir


// --- Arrastar com o rato ---
let aArrastar = false;      // está a arrastar neste momento?
let arrastou = false;       // mexeu-se o suficiente para contar como arrasto (e não como clique)?
let inicioX = 0;            // posição do rato quando carregou no botão
let scrollInicial = 0;      // posição do carrossel quando carregou no botão
let indiceInicial = 0;      // cartão que estava em destaque quando começou
let limiteEsquerda = 0;     // até onde o carrossel pode ir para trás (cartão anterior)
let limiteDireita = 0;      // até onde o carrossel pode ir para a frente (cartão seguinte)
let temporizador = null;    // temporizador que volta a ligar o "encaixe" depois de largar

carrossel.addEventListener("pointerdown", function (evento) {
  if (evento.pointerType !== "mouse") {
    return;   // dedo ou caneta: o próprio navegador trata do deslizar
  }
  evento.preventDefault();               // não seleciona texto ao arrastar

  // Se ainda havia um temporizador do arrasto anterior, cancela-o
  // (senão ligava o "encaixe" a meio deste arrasto e o cartão saltava)
  clearTimeout(temporizador);

  aArrastar = true;
  arrastou = false;
  inicioX = evento.clientX;
  scrollInicial = carrossel.scrollLeft;
  indiceInicial = cartaoMaisProximo();

  // Só se pode arrastar até ao cartão anterior ou até ao seguinte, nunca mais do que isso
  limiteEsquerda = posicaoDoCartao(Math.max(0, indiceInicial - 1));
  limiteDireita = posicaoDoCartao(Math.min(cartoes.length - 1, indiceInicial + 1));

  carrossel.classList.add("a-arrastar"); // desliga o "encaixe" enquanto arrasta (ver style.css)
});

window.addEventListener("pointermove", function (evento) {
  if (!aArrastar) {
    return;
  }
  const deslocamento = evento.clientX - inicioX;     // quanto o rato andou (negativo = para a esquerda)
  if (Math.abs(deslocamento) > 5) {
    arrastou = true;
  }

  // O carrossel segue o rato, mas fica preso entre os dois limites.
  // Assim o cartão seguinte nunca passa do sítio dele e não precisa de voltar para trás.
  let novaPosicao = scrollInicial - deslocamento;
  novaPosicao = Math.max(limiteEsquerda, Math.min(novaPosicao, limiteDireita));
  carrossel.scrollLeft = novaPosicao;
});

window.addEventListener("pointerup", function (evento) {
  if (!aArrastar) {
    return;
  }
  aArrastar = false;
  const deslocamento = evento.clientX - inicioX;

  // Se arrastou mais de 50px, passa para o cartão seguinte ou anterior
  let destino = indiceInicial;
  if (deslocamento < -50) {
    destino = indiceInicial + 1;   // arrastou para a esquerda: cartão seguinte
  } else if (deslocamento > 50) {
    destino = indiceInicial - 1;   // arrastou para a direita: cartão anterior
  }

  // Não deixa passar do primeiro nem do último cartão
  destino = Math.max(0, Math.min(destino, cartoes.length - 1));

  irParaCartao(destino);

  // Volta a ligar o "encaixe" só depois de a animação acabar
  temporizador = setTimeout(function () {
    carrossel.classList.remove("a-arrastar");
  }, 450);
});

// Se foi um arrasto, não conta como clique no cartão
carrossel.addEventListener("click", function (evento) {
  if (arrastou) {
    evento.stopPropagation();
    evento.preventDefault();
    arrastou = false;
  }
}, true);
