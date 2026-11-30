/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Tablet_Napper_Night_SleepInputs */



/**
* | output |
* | --- |
* | "Night sleep" |
*
* @param {Tablet_Napper_Night_SleepInputs} inputs
* @param {{ locale?: "en" | "pl" }} options
* @returns {LocalizedString}
*/
export const tablet_napper_night_sleep = /** @type {((inputs?: Tablet_Napper_Night_SleepInputs, options?: { locale?: "en" | "pl" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tablet_Napper_Night_SleepInputs, { locale?: "en" | "pl" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "pl") return /** @type {LocalizedString} */ ("Sen nocny")
	return /** @type {LocalizedString} */ ("Night sleep")
});