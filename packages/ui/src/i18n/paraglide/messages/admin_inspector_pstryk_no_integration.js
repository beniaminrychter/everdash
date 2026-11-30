/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Admin_Inspector_Pstryk_No_IntegrationInputs */



/**
* | output |
* | --- |
* | "No ha_Pstryk sensors detected in Home Assistant. Pick your buy price sensor manually below." |
*
* @param {Admin_Inspector_Pstryk_No_IntegrationInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const admin_inspector_pstryk_no_integration = /** @type {((inputs?: Admin_Inspector_Pstryk_No_IntegrationInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Admin_Inspector_Pstryk_No_IntegrationInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Nie wykryto sensorów ha_Pstryk w Home Assistant. Wybierz sensor ceny kupna ręcznie poniżej.")
	return /** @type {LocalizedString} */ ("No ha_Pstryk sensors detected in Home Assistant. Pick your buy price sensor manually below.")
});