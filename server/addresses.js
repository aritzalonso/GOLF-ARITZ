// Direcciones IPv4 de este ordenador en la red local, para decírselas a los amigos.

import os from 'node:os';

// Adaptadores que casi siempre son virtuales (WSL, máquinas virtuales…): no sirven a los amigos.
// 192.168.56.x es la red por defecto de VirtualBox, aunque el adaptador se llame "Ethernet 2"
const VIRTUAL_NAME = /vethernet|virtualbox|vmware|wsl|hyper-v|docker|loopback|tailscale|zerotier/i;
const VIRTUAL_ADDRESS = /^192\.168\.56\./;
const WIFI_NAME = /wi-?fi|wlan|inal[aá]mbrica|wireless/i;

export function localAddresses() {
  const result = [];
  for (const [name, infos] of Object.entries(os.networkInterfaces())) {
    for (const info of infos ?? []) {
      const ipv4 = info.family === 'IPv4' || info.family === 4;
      if (!ipv4 || info.internal) continue;
      const virtual = VIRTUAL_NAME.test(name) || VIRTUAL_ADDRESS.test(info.address);
      result.push({ name, address: info.address, virtual, wifi: WIFI_NAME.test(name) });
    }
  }
  // Primero el Wi-Fi, luego las demás reales y al final las virtuales
  const rank = (a) => (a.virtual ? 2 : a.wifi ? 0 : 1);
  return result.sort((a, b) => rank(a) - rank(b));
}

// Recuadro en la consola con la dirección que hay que escribir en el navegador
export function printAddresses({ port, mode }) {
  const line = '─'.repeat(62);
  const addresses = localAddresses();
  console.log(`\n${line}`);
  console.log(`  ARITZ GOLF · servidor (${mode})`);
  console.log(`\n  En este ordenador:        http://localhost:${port}`);
  if (addresses.length === 0) {
    console.log('\n  No se ha encontrado ninguna red. ¿Estás conectado al Wi-Fi?');
  } else {
    console.log('\n  Para tus amigos (en la misma red Wi-Fi), que escriban:');
    for (const { name, address, virtual } of addresses) {
      const note = virtual ? '   (seguramente virtual: no suele servir)' : '';
      console.log(`    ${name.padEnd(22).slice(0, 22)} → http://${address}:${port}${note}`);
    }
  }
  console.log(`${line}\n`);
}
