/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Forecast_DetailsInputs */



/**
* | output |
* | --- |
* | "Forecast details" |
*
* @param {Tablet_Forecast_DetailsInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_forecast_details = /** @type {((inputs?: Tablet_Forecast_DetailsInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Forecast_DetailsInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Szczegóły prognozy")
	return /** @type {LocalizedString} */ ("Forecast details")
});