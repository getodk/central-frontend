<!--
Copyright 2017 ODK Central Developers
See the NOTICE file at the top-level directory of this distribution and at
https://github.com/getodk/central-frontend/blob/master/NOTICE.

This file is part of ODK Central. It is subject to the license terms in
the LICENSE file found in the top-level directory of this distribution and at
https://www.apache.org/licenses/LICENSE-2.0. No part of ODK Central,
including this file, may be copied, modified, propagated, or distributed
except according to the terms contained in the LICENSE file.
-->
<template>
  <div id="user-edit-password" class="panel panel-simple">
    <div class="panel-heading">
      <h1 class="panel-title">{{ $t('title') }}</h1>
    </div>
    <div class="panel-body">
      <p v-if="config.oidcEnabled">{{ $t('oidcBody') }}</p>
      <form v-else-if="user.dataExists && user.id === currentUser.id"
        @submit.prevent="submit">
        <fieldset :disabled="submitInProgress">
          <input :value="currentUser.email" autocomplete="username">
          <form-group id="user-edit-password-old-password" v-model="oldPassword"
            type="password" :placeholder="$t('field.oldPassword')" required
            autocomplete="current-password"/>
          <form-group id="user-edit-password-new-password" v-model="newPassword"
            type="password" :placeholder="$t('field.newPassword')" required
            :has-error="tooShort || mismatch || pwned" autocomplete="new-password">
            <template #after>
              <transition name="collapse">
                <div v-if="pwned" class="collapsible-error">
                  <div class="collapsible-inner">
                    <p>{{ $t('alert.includedInBreach') }}</p>
                    <i18n-t keypath="moreInfo.clickHere.full">
                      <template #clickHere>
                        <a href="https://haveibeenpwned.com/Passwords" target="_blank" rel="noopener noreferrer">{{ $t('moreInfo.clickHere.clickHere') }}</a>
                      </template>
                    </i18n-t>
                  </div>
                </div>
              </transition>
            </template>
          </form-group>
          <form-group id="user-edit-password-confirm" v-model="confirm"
            type="password" :placeholder="$t('field.passwordConfirm')" required
            :has-error="mismatch" autocomplete="new-password"/>
          <button type="submit" class="btn btn-primary"
            :aria-disabled="awaitingResponse">
            {{ $t('action.change') }} <spinner :state="submitInProgress"/>
          </button>
        </fieldset>
      </form>
      <p v-else>{{ $t('cannotChange') }}</p>
    </div>
  </div>
</template>

<script>
import FormGroup from '../../form-group.vue';
import Spinner from '../../spinner.vue';

import useRequest from '../../../composables/request';
import { apiPaths } from '../../../util/request';
import { noop } from '../../../util/util';
import { useRequestData } from '../../../request-data';
import { checkPasswordPwnage } from '../../../util/password';

export default {
  name: 'UserEditPassword',
  components: { FormGroup, Spinner },
  inject: ['alert', 'config'],
  setup() {
    const { currentUser, user } = useRequestData();
    const { request, awaitingResponse } = useRequest();
    return { currentUser, user, request, awaitingResponse };
  },
  data() {
    return {
      oldPassword: '',
      newPassword: '',
      tooShort: false,
      confirm: '',
      mismatch: false,
      pwned: false,
      submitInProgress: false,
    };
  },
  watch: {
    newPassword() {
      this.pwned = false;
    },
  },
  methods: {
    validate() {
      this.tooShort = false;
      this.mismatch = false;
      this.pwned = false;

      if (this.newPassword.length < 10) {
        this.alert.danger(this.$t('alert.passwordTooShort'));
        this.tooShort = true;
        return false;
      }

      if (this.confirm !== this.newPassword) {
        this.alert.danger(this.$t('alert.mismatch'));
        this.mismatch = true;
        return false;
      }

      return true;
    },
    submit() {
      if (!this.validate()) return;

      this.submitInProgress = true;

      checkPasswordPwnage(this.request, this.newPassword)
        .then(isPwned => {
          if (isPwned) {
            this.pwned = true;
            return;
          }

          const data = { old: this.oldPassword, new: this.newPassword };
          this.request({
            method: 'PUT',
            url: apiPaths.password(this.user.id),
            data
          })
            .then(() => {
              this.alert.success(this.$t('alert.success'));

              // The Chrome password manager does not realize that the form was
              // submitted. Should we navigate to a different page so that it does?
            });
        })
        .catch(noop)
        .finally(() => {
          this.submitInProgress = false;
        });
    }
  }
};
</script>

<style lang="scss">
@import '../../../assets/scss/variables';

#user-edit-password input[autocomplete="username"] { display: none; }
.collapsible-error {
  display: grid;
  grid-template-rows: 1fr;
  color: $color-danger;
  font-size: 11px;
  margin: 25px 12px -25px;

  .collapsible-inner { overflow:hidden }
}
.collapse-enter-active, .collapse-leave-active { transition:grid-template-rows 0.3s ease, opacity 0.3s ease }
.collapse-enter-from,   .collapse-leave-to { grid-template-rows:0fr; opacity:0 }
</style>

<i18n lang="json5">
{
  "en": {
    // This is a title shown above a section of the page.
    "title": "Change Password",
    "oidcBody": "This Central server does not manage any login passwords.",
    "action": {
      "change": "Change password"
    },
    "cannotChange": "Only the owner of the account may directly set their own password.",
    "alert": {
      "includedInBreach": "This password has previously been included in a breach.",
      "mismatch": "Please check that your new passwords match.",
      "success": "Success! Your password has been updated."
    }
  }
}
</i18n>

<!-- Autogenerated by destructure.js -->
<i18n>
{
  "cs": {
    "title": "Změnit heslo",
    "oidcBody": "Tento centrální server nespravuje žádná přihlašovací hesla.",
    "action": {
      "change": "Změnit heslo"
    },
    "cannotChange": "Pouze majitel účtu si může přímo nastavit vlastní heslo.",
    "alert": {
      "mismatch": "Zkontrolujte, zda se vaše nová hesla shodují.",
      "success": "Úspěch! Vaše heslo bylo aktualizováno."
    }
  },
  "de": {
    "title": "Passwort ändern",
    "oidcBody": "Dieser Central-Server verwaltet keine Anmeldepasswörter.",
    "action": {
      "change": "Passwort ändern"
    },
    "cannotChange": "Nur der Besitzer des Kontos kann sein eigenes Passwort direkt setzen.",
    "alert": {
      "mismatch": "Bitte prüfen Sie, dass ihre neuen Passwörter übereinstimmen.",
      "success": "Ihr Passwort wurde erfolgreich aktualisiert."
    }
  },
  "es": {
    "title": "Cambiar contraseña",
    "oidcBody": "Este servidor central no gestiona ninguna contraseña de inicio de sesión.",
    "action": {
      "change": "Cambiar contraseña"
    },
    "cannotChange": "Solo el propietario de la cuenta puede establecer directamente su contraseña.",
    "alert": {
      "mismatch": "Verifique que sus nuevas credenciales coincidan.",
      "success": "¡Éxito! Su contraseña ha sido actualizada."
    }
  },
  "fr": {
    "title": "Changer le mot de passe",
    "oidcBody": "Ce serveur Central ne gère aucun mot de passe de connexion.",
    "action": {
      "change": "Changer le mot de passe"
    },
    "cannotChange": "Seul le propriétaire du compte peut directement définir son propre mot de passe.",
    "alert": {
      "includedInBreach": "Ce mot de passe a déjà été compromis lors d’une fuite de données.",
      "mismatch": "Veuillez vérifier que vos nouveaux mots de passe correspondent.",
      "success": "Succès ! Votre mot de passe a été mis à jour."
    }
  },
  "id": {
    "title": "Ubah Kata Sandi",
    "action": {
      "change": "Ubah Kata Sandi"
    },
    "cannotChange": "Hanya pemilik akun yang bisa mengatur kata sandi.",
    "alert": {
      "mismatch": "Harap periksa kesamaan kata sandi baru Anda.",
      "success": "Berhasil! Kata sandi telah diperbarui."
    }
  },
  "it": {
    "title": "Cambiare la password",
    "oidcBody": "Questo Central server non gestisce alcuna password di accesso.",
    "action": {
      "change": "Cambiare la password"
    },
    "cannotChange": "Solo il titolare dell'account può impostare direttamente la propria password.",
    "alert": {
      "mismatch": "Per favore verifica che le tue nuove password corrispondano.",
      "success": "L'operazione è riuscita con successo! La tua password è stata aggiornata."
    }
  },
  "ja": {
    "title": "パスワードの変更",
    "action": {
      "change": "パスワードの変更"
    },
    "cannotChange": "アカウントオーナーのみがパスワードを設定できます。",
    "alert": {
      "mismatch": "新しいパスワードが一致することを確認して下さい。",
      "success": "成功です！パスワードが更新されました。"
    }
  },
  "pt": {
    "title": "Mudar senha",
    "oidcBody": "Este servidor Central não gerencia nenhuma senha de login.",
    "action": {
      "change": "Mudar senha"
    },
    "cannotChange": "Apenas o proprietário da conta pode definir sua própria senha.",
    "alert": {
      "mismatch": "Por favor, certifique-se de que a suas novas senhas sejam iguais.",
      "success": "Sua senha foi atualizada com sucesso!"
    }
  },
  "sw": {
    "title": "Badilisha neno la siri",
    "oidcBody": "Seva hii ya Kati haidhibiti manenosiri yoyote ya kuingia.",
    "action": {
      "change": "Badilisha neno la siri"
    },
    "cannotChange": "Ni mmiliki wa akaunti pekee ndiye anayeweza kuweka nenosiri lake moja kwa moja.",
    "alert": {
      "mismatch": "Ni mmiliki wa akaunti pekee ndiye anayeweza kuweka nenosiri lake moja kwa moja.",
      "success": "Mafanikio! Nenosiri lako limesasishwa."
    }
  },
  "zh": {
    "title": "更改密码",
    "oidcBody": "此 Central 服务器不管理任何登录密码。",
    "action": {
      "change": "更改密码"
    },
    "cannotChange": "仅账户所有者可直接设置其本人密码。",
    "alert": {
      "mismatch": "请确认两次输入的新密码一致。",
      "success": "完成！您的密码已更新。"
    }
  },
  "zh-Hant": {
    "title": "變更密碼",
    "oidcBody": "此 Central 服器不管理任何登入密碼。",
    "action": {
      "change": "變更密碼"
    },
    "cannotChange": "只有帳戶所有者可以直接設定自己的密碼。",
    "alert": {
      "includedInBreach": "此密碼之前曾出現在洩漏事件中。",
      "mismatch": "請檢查您的新密碼是否符合。",
      "success": "成功！您的密碼已更新。"
    }
  }
}
</i18n>
