let cardapioData = {};
let cart = [];
let currentItem = {};
let confirmCallback = null;
let splitPayments = [];
let currentPaymentIndex = -1;
let dividirFocusedInput = null;

// Carregar cardápio do JSON
async function loadCardapio() {
  try {
    const response = await fetch("cardapio.json");
    cardapioData = await response.json();
    showCategory("Promoções", document.querySelector(".sessao-topo button"));
  } catch (err) {
    console.error("Erro ao carregar cardápio:", err);
    alert("Erro ao carregar cardápio. Verifique o arquivo cardapio.json");
  }
}

function showCategory(category, btn) {
  document
    .querySelectorAll(".sessao-topo button")
    .forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  const container = document.getElementById("cardapio");
  container.innerHTML = "";

  if (!cardapioData[category]) {
    container.innerHTML =
      '<p style="color:white; text-align:center; width:100%;">Categoria vazia</p>';
    return;
  }

  cardapioData[category].forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <img src="${item.img || "./img/default.png"}" alt="${
      item.nome
    }" onclick="openImagePopup('${item.img || "./img/default.png"}')">
      <h3>${item.nome}</h3>
      <p class="descricao">${item.descricao || ""}</p>
      <div class="options-row">
    `;

    if (item.opcoes && item.opcoes.length > 1) {
      item.opcoes.forEach((op, opi) => {
        const precoOp = item.precoBase[opi];
        card.innerHTML += `
          <div class="small-option">
            <p>${op}</p>
            <p>R$ ${precoOp.toFixed(2)}</p>
            <button class="btn" onclick="addToCart('${category}', ${index}, ${opi})">Adicionar</button>
          </div>
        `;
      });
    } else {
      const preco = Array.isArray(item.precoBase)
        ? item.precoBase[0]
        : item.precoBase;
      const opcoesTexto = item.opcoes ? item.opcoes.join(" ") : "";
      card.innerHTML += `
        <div class="small-option">
          <p>${opcoesTexto}</p>
          <p>R$ ${preco.toFixed(2)}</p>
        </div>
      </div>
      <button class="btn" onclick="addToCart('${category}', ${index})">Adicionar</button>
      `;
    }

    container.appendChild(card);
  });
}

let currentComboIndex = 0;
let comboMods = [];
let comboTotalExtras = 0;

function addToCart(category, index, op = 0) {
  const item = cardapioData[category][index];
  currentItem = {
    cat: category,
    i: index,
    op: op,
    precoBase: item.precoBase[op] || item.precoBase[0],
  };

  if (item.nome === "Batata G") {
    openBatataModal(item);
  } else if (item.combo) {
    currentComboIndex = 0;
    comboMods = [];
    comboTotalExtras = 0;
    customizeNextBurger(item);
  } else {
    openSingleBurgerModal(item);
  }
}

function openBatataModal(item) {
  document.getElementById(
    "popupCustomTitle"
  ).textContent = `Personalize sua ${item.nome}`;

  let optionsHTML = item.adicionais
    .map(
      (add) => `
    <label>
      <span>${add.nome}</span>
      <input type="checkbox" data-name="${add.nome}">
    </label>
  `
    )
    .join("");

  document.getElementById("popupQuestion").innerHTML = `
    <h4>Opções para Batata G</h4>
    <div class="veggie-options">
      ${optionsHTML}
    </div>
  `;

  document.getElementById("popupResumo").innerHTML = ""; // No extras pagos for Batata G

  document.getElementById("confirmCustomBtn").onclick = () =>
    confirmBatataCustom(item);

  openPopup("popupCustom");
}

function confirmBatataCustom(item) {
  let nomeFinal = item.nome;
  let selected = [];
  document
    .querySelectorAll('#popupQuestion input[type="checkbox"]:checked')
    .forEach((checkbox) => {
      selected.push(checkbox.dataset.name);
    });
  if (selected.length > 0) {
    nomeFinal += ` (${selected.join(", ")})`;
  }

  cart.push({ item: nomeFinal, price: currentItem.precoBase });
  updateCart();
  playSound("soundAdd");
  closePopup("popupCustom");
}

function customizeNextBurger(item) {
  if (currentComboIndex >= item.burgers.length) {
    // All burgers customized, add to cart
    let nomeFinal = item.nome;
    let modsStr = comboMods
      .map((mod, idx) => {
        let burgerName = item.burgers[idx];
        return mod ? `${burgerName}${mod}` : burgerName;
      })
      .join(" + ");
    nomeFinal += ` (${modsStr})`;

    const precoTotal = currentItem.precoBase + comboTotalExtras;

    cart.push({ item: nomeFinal, price: precoTotal });
    updateCart();
    playSound("soundAdd");

    // If Combo Plus, open Batata modal after
    if (item.nome === "Combo Plus!") {
      openBatataModalForCombo(item);
    } else {
      closePopup("popupCustom");
    }
    return;
  }

  const burger = item.burgers[currentComboIndex];
  const isSimples = burger.includes("Simples");

  let ingredients = getIngredsForComboCompat(item, burger).ingredients;

  ingredients = [...new Set(ingredients)];

  let ingredHTML = ingredients
    .map(
      (ing) => `
    <label>
      <span>${ing}</span>
      <input type="checkbox" data-ing="${ing}">
    </label>
  `
    )
    .join("");

  document.getElementById(
    "popupCustomTitle"
  ).textContent = `Personalize seu ${burger.toLowerCase()}`;

  document.getElementById("popupQuestion").innerHTML = `
    <h4>Ingredientes inclusos (marque para retirar)</h4>
    <div class="veggie-options">
      ${ingredHTML}
    </div>
  `;

  let paidExtras = item.paidExtras || [];
  if (!paidExtras.find((e) => e.nome === "Carne Costela Bovina")) {
    paidExtras.push({ nome: "Carne Costela Bovina", preco: 6 });
  }

  let extrasHTML = paidExtras
    .map(
      (extra) => `
    <div class="extra-option">
      <div class="nome-extra">${extra.nome}</div>
      <div class="preco-extra">R$ ${extra.preco.toFixed(2)}</div>
      <div class="extra-counter">
        <button onclick="changeExtra(this, -1)">−</button>
        <span data-preco="${extra.preco}" data-nome="${extra.nome}">0</span>
        <button onclick="changeExtra(this, 1)">+</button>
      </div>
    </div>
  `
    )
    .join("");

  document.getElementById("popupResumo").innerHTML = `
    <h4>Adicionais pagos</h4>
    <div class="extra-options">
      ${extrasHTML}
    </div>
    <div id="totalExtra" style="text-align: right; margin-top: 16px; font-weight: bold;">Total adicionais: R$ 0.00</div>
    <div id="totalItem" style="text-align: right; margin-top: 8px; font-size: 18px; font-weight: bold; color: var(--verde);">Total deste burger: R$ 0.00</div>
  `;

  document.getElementById("confirmCustomBtn").onclick = () =>
    confirmBurgerCustom(item);

  openPopup("popupCustom");
}

function confirmBurgerCustom(item) {
  let removidos = [];
  document
    .querySelectorAll('#popupQuestion input[type="checkbox"]:checked')
    .forEach((checkbox) => {
      removidos.push(checkbox.dataset.ing);
    });
  let mods = removidos.length > 0 ? ` sem ${removidos.join(", ")}` : "";

  let adicionais = [];
  let extrasThis = 0;
  document.querySelectorAll(".extra-counter span").forEach((span) => {
    const qtd = parseInt(span.textContent);
    if (qtd > 0) {
      adicionais.push(`+${qtd} ${span.dataset.nome}`);
      extrasThis += qtd * parseFloat(span.dataset.preco);
    }
  });
  if (adicionais.length > 0) {
    mods += ` ${adicionais.join(" ")}`;
  }

  comboMods.push(mods);
  comboTotalExtras += extrasThis;

  closePopup("popupCustom");
  currentComboIndex++;
  customizeNextBurger(item);
}

function openBatataModalForCombo(item) {
  document.getElementById(
    "popupCustomTitle"
  ).textContent = `Personalize sua Batata G`;

  let optionsHTML = item.adicionais
    .map(
      (add) => `
    <label>
      <span>${add.nome}</span>
      <input type="checkbox" data-name="${add.nome}">
    </label>
  `
    )
    .join("");

  document.getElementById("popupQuestion").innerHTML = `
    <h4>Opções para Batata G</h4>
    <div class="veggie-options">
      ${optionsHTML}
    </div>
  `;

  document.getElementById("popupResumo").innerHTML = "";

  document.getElementById("confirmCustomBtn").onclick = () => {
    let selected = [];
    document
      .querySelectorAll('#popupQuestion input[type="checkbox"]:checked')
      .forEach((checkbox) => {
        selected.push(checkbox.dataset.name);
      });
    if (selected.length > 0) {
      comboMods.push(`Batata G (${selected.join(", ")})`);
    } else {
      comboMods.push("Batata G");
    }
    // Since batata is included, no extra price

    // Now add the whole combo to cart
    let nomeFinal = item.nome;
    let modsStr = comboMods.join(" + ");
    nomeFinal += ` (${modsStr})`;

    const precoTotal = currentItem.precoBase + comboTotalExtras;

    cart.push({ item: nomeFinal, price: precoTotal });
    updateCart();
    playSound("soundAdd");
    closePopup("popupCustom");
  };

  openPopup("popupCustom");
}

function openSingleBurgerModal(item) {
  // Similar to customizeNextBurger but for non-combo
  currentComboIndex = 0;
  comboMods = [];
  comboTotalExtras = 0;
  customizeNextBurger({
    ...item,
    burgers: [item.opcoes ? item.opcoes[currentItem.op] : "Item"],
    combo: false,
  });
}

function changeExtra(btn, delta) {
  const counter = btn.parentNode;
  const span = counter.querySelector("span");
  let qtd = parseInt(span.textContent) + delta;
  if (qtd < 0) qtd = 0;
  span.textContent = qtd;

  // Atualizar totais
  updateExtrasTotal();
}

function updateExtrasTotal() {
  let totalExtras = 0;
  document.querySelectorAll(".extra-counter span").forEach((span) => {
    const qtd = parseInt(span.textContent);
    const preco = parseFloat(span.dataset.preco);
    totalExtras += qtd * preco;
  });

  document.getElementById(
    "totalExtra"
  ).textContent = `Total adicionais: R$ ${totalExtras.toFixed(2)}`;
  const totalItem = totalExtras; // Since per burger price is shared in combo base
  document.getElementById(
    "totalItem"
  ).textContent = `Total deste burger: R$ ${totalItem.toFixed(2)}`;
}

function updateCart() {
  const count = cart.length;
  const total = cart.reduce((s, i) => s + Number(i.price), 0).toFixed(2);

  document.getElementById("cartCount").textContent = count;
  document.getElementById("cartTotal").textContent = total;

  const itemsDiv = document.getElementById("cartItems");
  if (count === 0) {
    itemsDiv.innerHTML = '<p style="color:#999">Carrinho vazio</p>';
    document.getElementById("footerCart").classList.remove("expanded");
    return;
  }

  itemsDiv.innerHTML = cart
    .map(
      (c, i) => `
    <p>
      <span>${c.item} - R$ ${Number(c.price).toFixed(2)}</span>
      <button class="removeBtn" onclick="removeFromCart(${i})">X</button>
    </p>
  `
    )
    .join("");

  localStorage.setItem("cart", JSON.stringify(cart));
}

function removeFromCart(index) {
  cart.splice(index, 1);
  updateCart();
  playSound("soundClick");
}

function clearCart() {
  cart = [];
  updateCart();
  playSound("soundClick");
}

function getCartTotal() {
  return cart.reduce((s, i) => s + Number(i.price), 0);
}

// Funções de popup, som, etc
function playSound(id) {
  const sound = document.getElementById(id);
  if (sound) sound.play().catch(() => {});
}

function openPopup(id) {
  document.getElementById("backdrop").classList.add("show");
  document.getElementById(id).classList.add("show");
}

function closePopup(id, callback) {
  document.getElementById(id).classList.remove("show");
  document.getElementById("backdrop").classList.remove("show");
  setTimeout(() => {
    document.getElementById("backdrop").classList.remove("hiding");
    if (callback) callback();
  }, 300);
}

function closeAllPopups(callback) {
  document
    .querySelectorAll(".popup.show")
    .forEach((p) => p.classList.remove("show"));
  document.getElementById("backdrop").classList.remove("show");
  setTimeout(callback || (() => {}), 300);
}

function showStartScreen() {
  document.getElementById("startScreen").classList.remove("hidden");
  document.body.classList.add("start-active");
}

document.getElementById("startScreen").addEventListener("click", () => {
  document.getElementById("startScreen").classList.add("hidden");
  document.body.classList.remove("start-active");
  playSound("soundClick");
});

function closePopupCustom() {
  closePopup("popupCustom");
}

function closeCustomAlert() {
  closePopup("customAlert");
  playSound("soundClick");
}

function showCustomAlert(message) {
  document.getElementById("alertMessage").textContent = message;
  openPopup("customAlert");
}

function showCustomConfirm(message, callback) {
  document.getElementById("confirmMessage").textContent = message;
  confirmCallback = callback;
  openPopup("customConfirm");
  playSound("soundClick");
}

function closeCustomConfirm(result, callback) {
  closePopup("customConfirm", callback ? callback : () => closeBackdrop());
  if (confirmCallback) {
    confirmCallback(result);
    confirmCallback = null;
  }
}

const teclado = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M"],
];
const keyboardDiv = document.getElementById("keyboard");
keyboardDiv.innerHTML = "";
teclado.forEach((row) => {
  row.forEach((l) => {
    const btn = document.createElement("button");
    btn.textContent = l;
    btn.onclick = () => {
      tryEnterFullscreen();
      document.getElementById("inputNome").value += l;
      playSound("soundClick");
    };
    keyboardDiv.appendChild(btn);
  });
});
const btnSpace = document.createElement("button");
btnSpace.textContent = "␣";
btnSpace.className = "space";
btnSpace.onclick = () => {
  document.getElementById("inputNome").value += " ";
  playSound("soundClick");
};
keyboardDiv.appendChild(btnSpace);
const btnBack = document.createElement("button");
btnBack.textContent = "⌫";
btnBack.className = "backspace";
btnBack.onclick = () => {
  const input = document.getElementById("inputNome");
  input.value = input.value.slice(0, -1);
  playSound("soundClick");
};
keyboardDiv.appendChild(btnBack);
const trocoKeyboardDiv = document.getElementById("trocoKeyboard");
const trocoKeys = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ".", "⌫"];
trocoKeys.forEach((key) => {
  const btn = document.createElement("button");
  btn.textContent = key;
  btn.onclick = () => {
    const input = document.getElementById("inputTroco");
    if (key === "⌫") input.value = input.value.slice(0, -1);
    else if (key === "." && !input.value.includes(".")) input.value += key;
    else if (key !== ".") input.value += key;
    playSound("soundClick");
  };
  trocoKeyboardDiv.appendChild(btn);
});
function escapeHtml(text) {
  const map = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return String(text).replace(/[&<>"']/g, function (m) {
    return map[m];
  });
}
function getIngredsForComboCompat(item, burger) {
  if (item.simplesIngredients && burger.includes("Simples")) {
    return { ingredients: item.simplesIngredients };
  } else {
    return {
      ingredients:
        item.duploIngredients ||
        item.ingredients ||
        item.ingredientesPadrao ||
        [],
    };
  }
}
function mostrarResumo() {
  if (cart.length === 0) {
    showCustomAlert("Carrinho vazio");
    return;
  }
  const resumoDiv = document.getElementById("resumoItens");
  resumoDiv.innerHTML =
    cart
      .map(
        (c) =>
          `<div style="display:flex;justify-content:space-between;padding:6px 0;"><div>${escapeHtml(
            c.item
          )}</div><div>R$ ${Number(c.price).toFixed(2)}</div></div>`
      )
      .join("") +
    `<hr><div style="text-align:right;"><strong>Total: R$ ${cart
      .reduce((s, c) => s + Number(c.price), 0)
      .toFixed(2)}</strong></div>`;
  openPopup("popupResumoPedido");
  playSound("soundClick");
}
function closeResumoPopup() {
  closePopup("popupResumoPedido", () => closeBackdrop());
}
function reiniciarPedido() {
  cart = [];
  updateCart();
  closeAllPopups();
  showCategory("Promoções", document.querySelector(".sessao-topo button"));
  showStartScreen();
}
function openPixPopup() {
  document.getElementById(
    "pixTotal"
  ).innerText = `Total: R$ ${getCartTotal().toFixed(2)}`;
  closePaymentPopup(() => {
    openPopup("popupPix");
  });
}
function closePix(callback) {
  closePopup("popupPix", callback ? callback : () => closeBackdrop());
}
function confirmPix() {
  splitPayments = [{ value: getCartTotal(), method: "PIX", troco: 0 }];
  closePix(() => proceedToNome());
}
function openImagePopup(src) {
  document.getElementById("enlargedImage").src = src;
  openPopup("popupImage");
  playSound("soundClick");
}
function closeImagePopup(callback) {
  closePopup("popupImage", callback ? callback : () => closeBackdrop());
}
document.addEventListener("DOMContentLoaded", () => {
  try {
    cart = JSON.parse(localStorage.getItem("cart") || "[]");
  } catch (e) {
    cart = [];
  }
  tryEnterFullscreen();
  showStartScreen();
  updateCart();
  loadCardapio();
  setInterval(() => {
    document.getElementById("relogio").textContent =
      new Date().toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      });
  }, 1000);
  document.body.addEventListener(
    "click",
    (e) => {
      if (e.target.tagName === "BUTTON") playSound("soundClick");
    },
    true
  );
  // Corrigir lógica do carrinho expandir
  document.getElementById("toggleCart").addEventListener("click", toggleCart);

  // Adicionar touch para todo o footer minimizado
  const footer = document.getElementById("footerCart");
  footer.addEventListener("click", (e) => {
    if (!footer.classList.contains("expanded")) {
      toggleCart();
    }
  });

  // Suporte para drag/swipe up
  let touchStartY = 0;
  let touchEndY = 0;
  footer.addEventListener("touchstart", (e) => {
    touchStartY = e.touches[0].clientY;
  });
  footer.addEventListener("touchmove", (e) => {
    touchEndY = e.touches[0].clientY;
  });
  footer.addEventListener("touchend", () => {
    if (touchStartY - touchEndY > 50) {
      // Swipe up mais de 50px
      if (!footer.classList.contains("expanded")) {
        toggleCart();
      }
    } else if (touchEndY - touchStartY > 50) {
      // Swipe down
      if (footer.classList.contains("expanded")) {
        toggleCart();
      }
    }
  });

  // Quando expandido, tocar em qualquer parte para minimizar (exceto botões internos)
  footer.addEventListener("click", (e) => {
    if (
      footer.classList.contains("expanded") &&
      e.target.tagName !== "BUTTON" &&
      !e.target.classList.contains("removeBtn")
    ) {
      toggleCart();
    }
  });
});
function tryEnterFullscreen() {
  if (document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else if (document.documentElement.webkitRequestFullscreen) {
    document.documentElement.webkitRequestFullscreen().catch(() => {});
  }
}

// Funções de pagamento (adicionar se necessário, assumindo original tem mais)
function openPaymentPopup() {
  // Implementação original...
}

function closePaymentPopup(callback) {
  closePopup("popupPayment", callback);
}

function selectSinglePayment(method) {
  // Implementação original...
}

function proceedToNome() {
  // Implementação original...
}

function confirmNome() {
  // Implementação original...
}

function closeNome() {
  closePopup("popupNome");
}

function confirmTroco() {
  // Implementação original...
}

function closeTrocoPopup() {
  closePopup("popupTroco");
}

function toggleCart() {
  const footer = document.getElementById("footerCart");
  footer.classList.toggle("expanded");
  playSound("soundClick");
}
