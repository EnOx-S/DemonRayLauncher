/**
 * @author Luuxis
 * Licensed under CC BY-NC 4.0
 * https://creativecommons.org/licenses/by-nc/4.0/
 *
 * Edited by CentralCorp Team
 */
'use strict';

import { database, changePanel, accountSelect, Slider, showLoadingOverlay, hideLoadingOverlay, t } from '../utils.js';

const os = require('os');
const pkg = require('../package.json');
const settings_url = pkg.user ? `${pkg.settings}/${pkg.user}` : pkg.settings;

class Settings {
    static id = "settings";

    async init(config) {
        this.config = config;
        this.database = await new database().init();
        this.initSettingsDefault();
        this.initTab();
        this.initAccount();
        this.initRam();
        this.initLauncherSettings();
        this.headplayer();
    }

    async refreshData() {
        const roleEl = document.querySelector('.player-role');
        const monnaieEl = document.querySelector('.player-monnaie');
        if (roleEl) roleEl.innerHTML = '';
        if (monnaieEl) monnaieEl.innerHTML = '';
        await this.initOthers();
        await this.updateAccountImage();
        hideLoadingOverlay();
    }

    async headplayer() {
        const selected = await this.database.get('1234', 'accounts-selected');
        if (!selected?.value?.selected) return;
        const account = (await this.database.get(selected.value.selected, 'accounts'))?.value;
        if (!account) return;
        const timestamp = new Date().getTime();
        const skin_url = `https://minotar.net/helm/${account.name}/100.png?t=${timestamp}`;
        const playerHead = document.querySelector(".player-head");
        if (playerHead) {
            playerHead.style.backgroundImage = `url(${skin_url})`;
        }
    }

    async updateAccountImage() {
        const uuid = (await this.database.get('1234', 'accounts-selected')).value;
        const account = (await this.database.get(uuid.selected, 'accounts')).value;
        const timestamp = new Date().getTime();

        const accountDiv = document.getElementById(account.uuid);
        if (accountDiv) {
            const accountImage = accountDiv.querySelector('.account-image');
            if (accountImage) {
                accountImage.src = `https://minotar.net/helm/${account.name}/100.png?t=${timestamp}`;
            }
        }
    }

    async initOthers() {
        const uuid = (await this.database.get('1234', 'accounts-selected')).value;
        const account = (await this.database.get(uuid.selected, 'accounts')).value;

        this.updatePlayerName(account);
        this.updateRole(account);
        this.updateMoney(account);
        this.updateWhitelist(account);
        await this.updateBackground(account);
    }

    updatePlayerName(account) {
        const playerName = document.querySelector('.player-name');
        if (playerName && account?.name) {
            playerName.textContent = account.name;
        }
    }

    updateRole(account) {
        const roleEl = document.querySelector('.player-role');
        if (!roleEl) return;
        if (this.config.role && account.user_info.role) {
            roleEl.style.display = '';
            roleEl.textContent = account.user_info.role.name;
        } else {
            roleEl.style.display = "none";
        }
    }

    updateMoney(account) {
        const monnaieEl = document.querySelector('.player-monnaie');
        if (!monnaieEl) return;
        if (this.config.money) {
            monnaieEl.style.display = '';
            monnaieEl.textContent = `${account.user_info.monnaie} pts`;
        } else {
            monnaieEl.style.display = "none";
        }
    }

    updateWhitelist(account) {
        const playBtn = document.querySelector(".play-btn");
        if (!playBtn) return;
        const playText = playBtn.querySelector(".play-text");

        if (this.config.whitelist_activate &&
            (!this.config.whitelist.includes(account.name) &&
                !this.config.whitelist_roles.includes(account.user_info.role.name))) {
            playBtn.style.background = "#52525b";
            playBtn.style.pointerEvents = "none";
            playBtn.style.boxShadow = "none";
            if (playText) playText.textContent = t('unavailable');
        } else {
            playBtn.style.background = "";
            playBtn.style.pointerEvents = "auto";
            playBtn.style.boxShadow = "";
            playBtn.style.opacity = "1";
            if (playText) playText.textContent = t('play');
        }
    }

    updateBackground(account) {
        return new Promise((resolve) => {
            const defaultBg = 'assets/images/background/2.jpg';
            let backgroundUrl = null;

            if (this.config.role_data && account.user_info && account.user_info.role) {
                for (const roleKey in this.config.role_data) {
                    if (this.config.role_data.hasOwnProperty(roleKey)) {
                        const role = this.config.role_data[roleKey];
                        if (account.user_info.role.name === role.name && role.background) {
                            const urlPattern = /^(https?:\/\/)/;
                            if (urlPattern.test(role.background)) {
                                backgroundUrl = role.background;
                            }
                            break;
                        }
                    }
                }
            }

            const finalBgUrl = backgroundUrl || defaultBg;
            const img = new Image();
            img.onload = () => {
                document.body.style.background = `linear-gradient(rgba(8, 8, 12, 0.25), rgba(8, 8, 12, 0.25)), url(${finalBgUrl}) #08080c no-repeat center center`;
                document.body.style.backgroundSize = 'cover';
                resolve();
            };

            img.onerror = () => {
                document.body.style.background = `linear-gradient(rgba(8, 8, 12, 0.25), rgba(8, 8, 12, 0.25)), url(${defaultBg}) #08080c no-repeat center center`;
                document.body.style.backgroundSize = 'cover';
                resolve();
            };

            img.src = finalBgUrl;
        });
    }

    initAccount() {
        document.querySelector('.accounts').addEventListener('click', async (e) => {
            const accountElement = e.target.closest('.account');
            if (!accountElement) return;

            const uuid = accountElement.id;
            const selectedaccount = await this.database.get('1234', 'accounts-selected');

            if (e.target.closest('.account-delete')) {
                this.database.delete(uuid, 'accounts');
                document.querySelector('.accounts').removeChild(accountElement);

                if (!document.querySelector('.accounts').children.length) {
                    changePanel("login");
                    return;
                }

                if (uuid === selectedaccount?.value?.selected) {
                    const allAccounts = await this.database.getAll('accounts');
                    if (Array.isArray(allAccounts) && allAccounts.length > 0) {
                        const newUuid = allAccounts[0]?.value?.uuid;
                        if (newUuid) {
                            this.database.update({ uuid: "1234", selected: newUuid }, 'accounts-selected');
                            accountSelect(newUuid);
                        }
                    } else {
                        changePanel("login");
                    }
                }
                return;
            }

            showLoadingOverlay();
            accountSelect(uuid);
            await this.database.update({ uuid: "1234", selected: uuid }, 'accounts-selected');
            await this.refreshData();
        });

        document.querySelector('.add-account').addEventListener('click', () => {
            document.querySelector(".cancel-login").style.display = "block";
            changePanel("login");
        });
    }

    async initRam() {
        const ramDatabase = (await this.database.get('1234', 'ram'))?.value;
        const totalMem = Math.trunc(os.totalmem() / 1073741824 * 10) / 10;
        const freeMem = Math.trunc(os.freemem() / 1073741824 * 10) / 10;

        document.getElementById("total-ram").textContent = `${totalMem} Go RAM`;
        document.getElementById("free-ram").textContent = `${freeMem} Go RAM disponible`;

        const sliderDiv = document.querySelector(".memory-slider");
        sliderDiv.setAttribute("max", Math.trunc((80 * totalMem) / 100));

        const ram = ramDatabase ? ramDatabase : { ramMin: this.config.ram_min, ramMax: this.config.ram_max };
        const slider = new Slider(".memory-slider", parseFloat(ram.ramMin), parseFloat(ram.ramMax));

        const minSpan = document.querySelector(".slider-touch-left span");
        const maxSpan = document.querySelector(".slider-touch-right span");

        minSpan.setAttribute("value", `${ram.ramMin} Go`);
        maxSpan.setAttribute("value", `${ram.ramMax} Go`);

        slider.on("change", (min, max) => {
            minSpan.setAttribute("value", `${min} Go`);
            maxSpan.setAttribute("value", `${max} Go`);
            this.database.update({ uuid: "1234", ramMin: `${min}`, ramMax: `${max}` }, 'ram');
        });
    }

    async initLauncherSettings() {
        let launcherDatabase = (await this.database.get('1234', 'launcher'))?.value;
        let settingsLauncher = {
            uuid: "1234",
            launcher: {
                close: launcherDatabase?.launcher?.close || 'close-launcher'
            }
        };

        let closeLauncher = document.getElementById("launcher-close");
        let closeAll = document.getElementById("launcher-close-all");
        let openLauncher = document.getElementById("launcher-open");

        if (settingsLauncher.launcher.close === 'close-launcher') {
            closeLauncher.checked = true;
        } else if (settingsLauncher.launcher.close === 'close-all') {
            closeAll.checked = true;
        } else if (settingsLauncher.launcher.close === 'open-launcher') {
            openLauncher.checked = true;
        }

        closeLauncher.addEventListener("change", () => {
            if (closeLauncher.checked) {
                openLauncher.checked = false;
                closeAll.checked = false;
            }
            if (!closeLauncher.checked) closeLauncher.checked = true;
            settingsLauncher.launcher.close = 'close-launcher';
            this.database.update(settingsLauncher, 'launcher');
        });

        closeAll.addEventListener("change", () => {
            if (closeAll.checked) {
                closeLauncher.checked = false;
                openLauncher.checked = false;
            }
            if (!closeAll.checked) closeAll.checked = true;
            settingsLauncher.launcher.close = 'close-all';
            this.database.update(settingsLauncher, 'launcher');
        });

        openLauncher.addEventListener("change", () => {
            if (openLauncher.checked) {
                closeLauncher.checked = false;
                closeAll.checked = false;
            }
            if (!openLauncher.checked) openLauncher.checked = true;
            settingsLauncher.launcher.close = 'open-launcher';
            this.database.update(settingsLauncher, 'launcher');
        });
    }

    initTab() {
        let TabBtn = document.querySelectorAll('.tab-btn');
        let TabContent = document.querySelectorAll('.tabs-settings-content');

        for (let i = 0; i < TabBtn.length; i++) {
            TabBtn[i].addEventListener('click', () => {
                if (TabBtn[i].classList.contains('save-tabs-btn')) return;
                for (let j = 0; j < TabBtn.length; j++) {
                    TabContent[j].classList.remove('active-tab-content');
                    TabBtn[j].classList.remove('active-tab-btn');
                }
                TabContent[i].classList.add('active-tab-content');
                TabBtn[i].classList.add('active-tab-btn');
            });
        }

        document.querySelector('.save-tabs-btn').addEventListener('click', async () => {
            document.querySelector('.default-tab-btn').click();
            showLoadingOverlay();
            changePanel("home");
            await this.refreshData();
        });

        document.getElementById('settings-sidebar-title').textContent = t('settings');
        document.getElementById('accounts-title').textContent = t('accounts');
        document.getElementById('accounts-tab').innerHTML = `<i class="bi bi-person"></i><span>${t('accounts')}</span>`;
        document.getElementById('ram-tab').innerHTML = `<i class="bi bi-memory"></i><span>${t('ram_settings')}</span>`;
        document.getElementById('launch-tab').innerHTML = `<i class="bi bi-rocket-takeoff"></i><span>${t('launcher_loading')}</span>`;
        document.getElementById('save-tab').innerHTML = `<i class="bi bi-check2"></i><span>${t('save')}</span>`;

        document.getElementById('add-account-btn').innerHTML = `<i class="bi bi-plus-lg"></i><span>${t('add_account')}</span>`;
        document.getElementById('ram-title').textContent = t('ram_settings');
        document.getElementById('ram-info').innerHTML = t('ram_detailed_info');
        document.getElementById('total-ram').textContent = t('total_ram');
        document.getElementById('free-ram').textContent = t('free_ram');
        document.getElementById('launch-title').textContent = t('launcher_loading');
        document.getElementById('close-launcher-text').textContent = t('close_launcher');
        document.getElementById('close-all-text').textContent = t('close_all');
        document.getElementById('open-launcher-text').textContent = t('open_launcher');
    }

    async initSettingsDefault() {
        if (!(await this.database.getAll('accounts-selected')).length) {
            this.database.add({ uuid: "1234" }, 'accounts-selected');
        }

        if (!(await this.database.getAll('java-path')).length) {
            this.database.add({ uuid: "1234", path: false }, 'java-path');
        }

        if (!(await this.database.getAll('java-args')).length) {
            this.database.add({ uuid: "1234", args: [] }, 'java-args');
        }

        if (!(await this.database.getAll('launcher')).length) {
            this.database.add({
                uuid: "1234",
                launcher: {
                    close: 'close-launcher'
                }
            }, 'launcher');
        }

        if (!(await this.database.getAll('ram')).length) {
            this.database.add({ uuid: "1234", ramMin: "2", ramMax: "4" }, 'ram');
        }

        if (!(await this.database.getAll('screen')).length) {
            this.database.add({ uuid: "1234", screen: { width: "1280", height: "720" } }, 'screen');
        }
    }

    getAzAuthUrl() {
        const baseUrl = settings_url.endsWith('/') ? settings_url : `${settings_url}/`;
        return pkg.env === 'azuriom'
            ? baseUrl
            : this.config.azauth.endsWith('/')
                ? this.config.azauth
                : `${this.config.azauth}/`;
    }
}

export default Settings;
