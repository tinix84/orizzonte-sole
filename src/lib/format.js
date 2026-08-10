const decimal = new Intl.NumberFormat("it-IT", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

export const formatDecimal = (value, digits = 2) =>
  Number(value).toLocaleString("it-IT", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

export const formatMetric = (value) => decimal.format(Number(value));

export const statusMeta = {
  free: {
    label: "VISUALE LIBERA",
    sentence: "Il centro del Sole resta sopra il profilo reale dell’orizzonte.",
  },
  marginal: {
    label: "VISUALE MARGINALE",
    sentence: "Il centro del Sole sfiora il profilo reale dell’orizzonte.",
  },
  blocked: {
    label: "BLOCCATO DAI MONTI",
    sentence: "Il terreno lungo il raggio nasconde il centro del Sole.",
  },
  sunset: {
    label: "SOLE TRAMONTATO",
    sentence: "Il centro del Sole è già sotto l’orizzonte astronomico.",
  },
};
