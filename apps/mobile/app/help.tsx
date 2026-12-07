import { Notice, P, H1, Screen } from '../src/ui';
import { t } from '../src/i18n';
export default function Help() {
  return <Screen><H1>{t('help')}</H1><Notice tone="danger" text={t('emergency')} /><P>Received an alert you do not recognise? Open it and choose “Report & block”. You never have to respond, and the sender never sees your details.</P><P>Not receiving alerts? Check channels and quiet hours in Settings, and make sure your email or phone is verified.</P></Screen>;
}
