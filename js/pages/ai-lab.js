const API = "/api";
const FEATURES = [
 {key:"Temperature_C",unit:"°C",en:"Temperature",uz:"Harorat",hint:"2–35"},
 {key:"TDS_ppm",unit:"ppm",en:"Total dissolved solids (TDS)",uz:"Umumiy erigan moddalar (TDS)",hint:"30–1932"},
 {key:"EC_uScm",unit:"µS/cm",en:"Electrical conductivity (EC)",uz:"Elektr o'tkazuvchanligi (EC)",hint:"51–3657"},
 {key:"Turbidity_raw",unit:"sensor units",en:"Turbidity sensor value",uz:"Loyqalik sensori qiymati",hint:"Dataset scale"},
 {key:"pH",unit:"pH",en:"pH",uz:"pH",hint:"4.0–10.5"},
 {key:"Hardness_mgL",unit:"mg/L",en:"Total hardness",uz:"Umumiy qattiqlik",hint:"20–500"},
 {key:"Chlorine_mgL",unit:"mg/L",en:"Chlorine",uz:"Xlor",hint:"0–1.46"},
 {key:"Nitrate_mgL",unit:"mg/L",en:"Nitrate",uz:"Nitrat",hint:"0–80"}
];
const TEXT = {
 en:{labTitle:"AI Water Quality Laboratory",labIntro:"Train, evaluate and compare classification models using the integrated water-quality dataset before assessing a new sample.",records:"records",inputFeatures:"input parameters",algorithms:"algorithms",datasetTitle:"Dataset & model validation",datasetDesc:"A transparent overview of the data used to develop the classifiers.",connecting:"Connecting to AI service",totalRecords:"Total observations",datasetRowsNote:"Rows in supplied dataset",inputVariables:"Input variables",predictorVariables:"Predictor parameters",potableSamples:"Potable samples",nonPotableSamples:"Non-potable samples",datasetProfile:"Dataset profile",datasetProfileDesc:"Distribution of target classes and parameter coverage.",potable:"Potable",notPotable:"Not potable",parameter:"Parameter",mean:"Mean",median:"Median",minimum:"Minimum",maximum:"Maximum",stdDeviation:"Std. deviation",modelTitle:"Model training & comparison",modelDesc:"Select any combination of up to eight predictors. All three models use the same stratified hold-out test set.",trainModels:"Train all models",chooseParameters:"Choose input parameters",chooseUpToEight:"Choose 1–8 variables for this experiment.",splitNote:"Evaluation protocol: stratified 80% training / 20% testing, fixed random seed (42).",performanceTitle:"Held-out test performance",performanceDesc:"Metrics are calculated from predictions on unseen test observations.",trainToSee:"Train the models to display comparative results.",metricFootnote:"Accuracy, precision, recall, F1-score and ROC-AUC are reported as percentages. Results depend on the selected predictors and dataset split.",assessmentTitle:"Assess a water sample",assessmentDesc:"Use manual measurements or import the latest available readings from the connected ESP32 device.",manualEntry:"Manual entry",deviceEntry:"ESP32 device",manualHint:"Enter measured values for the selected parameters.",deviceHint:"ESP32 readings (including device-reported EC) are imported; missing fields can be entered manually.",predictionModel:"Prediction model",modelSelectionHelp:"Choose which trained classifier evaluates this sample.",analyzeSample:"Analyze sample",modelAssessment:"MODEL ASSESSMENT",modelConfidence:"Model confidence",interpretationTitle:"Scientific interpretation",interpretationText:"The classifier estimates the class represented in the supplied dataset. A model prediction or confidence score is not a regulatory certification of drinking-water safety. Confirm critical results using validated laboratory methods and applicable drinking-water standards.",training:"Training models…",trained:"Models trained successfully.",trainError:"Training failed. Check that the AI service is running.",selectError:"Select between one and eight parameters.",missingValues:"Complete all selected parameter values.",predicting:"Analyzing sample…",predictionError:"Prediction failed. Train the models first.",potableResult:"Potable class",unsafeResult:"Not-potable class",deviceLoaded:"Latest available device readings imported.",deviceError:"Could not retrieve device readings. Check Firebase connection.",noDeviceValues:"No usable sensor readings were found.",accuracy:"Accuracy",precision:"Precision",recall:"Recall",f1:"F1-score",auc:"ROC-AUC",testSet:"test observations",confusion:"Confusion matrix · TN / FP / FN / TP",noMissing:"No missing values",loading:"Loading dataset information…",apiUnavailable:"AI service unavailable"},
 uz:{labTitle:"Sun’iy intellekt asosida suv tahlili laboratoriyasi",labIntro:"Yangi namunani baholashdan oldin integratsiyalangan suv sifati datasetida klassifikatsiya modellarini o‘qiting, baholang va taqqoslang.",records:"ta yozuv",inputFeatures:"kirish parametri",algorithms:"algoritm",datasetTitle:"Dataset va model validatsiyasi",datasetDesc:"Klassifikatsiya modellarini yaratishda foydalanilgan ma’lumotlar haqida shaffof ma’lumot.",connecting:"AI xizmati bilan bog‘lanmoqda",totalRecords:"Jami kuzatuvlar",datasetRowsNote:"Datasetdagi yozuvlar soni",inputVariables:"Kirish o‘zgaruvchilari",predictorVariables:"Bashorat qiluvchi parametrlar",potableSamples:"Ichishga yaroqli namunalar",nonPotableSamples:"Ichishga yaroqsiz namunalar",datasetProfile:"Dataset tarkibi",datasetProfileDesc:"Maqsadli sinflar taqsimoti va parametrlar qamrovi.",potable:"Yaroqli",notPotable:"Yaroqsiz",parameter:"Parametr",mean:"O‘rtacha",median:"Mediana",minimum:"Minimum",maximum:"Maksimum",stdDeviation:"Standart og‘ish",modelTitle:"Modellarni o‘qitish va taqqoslash",modelDesc:"Sakkizta parametrdan istalgan miqdorini tanlang. Uchala model bir xil stratifikatsiyalangan test to‘plamida baholanadi.",trainModels:"Barcha modellarni o‘qitish",chooseParameters:"Kirish parametrlarini tanlang",chooseUpToEight:"Ushbu tajriba uchun 1–8 ta o‘zgaruvchini tanlang.",splitNote:"Baholash protokoli: 80% o‘qitish / 20% test, stratifikatsiya va o‘zgarmas random seed (42).",performanceTitle:"Test to‘plamidagi natijalar",performanceDesc:"Ko‘rsatkichlar model o‘qitishda qatnashmagan test kuzatuvlari asosida hisoblanadi.",trainToSee:"Taqqoslama natijalarni ko‘rish uchun modellarni o‘qiting.",metricFootnote:"Accuracy, Precision, Recall, F1-score va ROC-AUC foizlarda beriladi. Natijalar tanlangan parametrlar va test ajratilishiga bog‘liq.",assessmentTitle:"Suv namunasini baholash",assessmentDesc:"Qiymatlarni qo‘lda kiriting yoki ESP32 qurilmasidan mavjud so‘nggi o‘lchovlarni yuklang.",manualEntry:"Qo‘lda kiritish",deviceEntry:"ESP32 qurilmasi",manualHint:"Tanlangan parametrlar uchun o‘lchangan qiymatlarni kiriting.",deviceHint:"ESP32 o‘lchovlari, jumladan qurilma yuborgan EC ham yuklanadi; yetishmayotgan qiymatlarni qo‘lda kiriting.",predictionModel:"Bashorat modeli",modelSelectionHelp:"Namunani qaysi o‘qitilgan model baholashini tanlang.",analyzeSample:"Namunani tahlil qilish",modelAssessment:"MODEL BAHOSI",modelConfidence:"Model ishonchliligi",interpretationTitle:"Ilmiy izoh",interpretationText:"Klassifikator taqdim etilgan datasetda ifodalangan sinfni baholaydi. Model bashorati yoki ishonchlilik ko‘rsatkichi ichimlik suvi xavfsizligi bo‘yicha me’yoriy sertifikat hisoblanmaydi. Muhim natijalarni tasdiqlangan laboratoriya usullari va amaldagi ichimlik suvi standartlari asosida tekshiring.",training:"Modellar o‘qitilmoqda…",trained:"Modellar muvaffaqiyatli o‘qitildi.",trainError:"O‘qitish amalga oshmadi. AI xizmati ishlayotganini tekshiring.",selectError:"Birdan sakkiztagacha parametr tanlang.",missingValues:"Tanlangan barcha parametrlar qiymatini kiriting.",predicting:"Namuna tahlil qilinmoqda…",predictionError:"Bashorat bajarilmadi. Avval modellarni o‘qiting.",potableResult:"Yaroqli sinfi",unsafeResult:"Yaroqsiz sinfi",deviceLoaded:"Qurilmadan mavjud so‘nggi o‘lchovlar yuklandi.",deviceError:"Qurilma qiymatlarini olish imkoni bo‘lmadi. Firebase ulanishini tekshiring.",noDeviceValues:"Foydalanish mumkin bo‘lgan sensor qiymatlari topilmadi.",accuracy:"Aniqlik",precision:"Precision",recall:"Recall",f1:"F1-score",auc:"ROC-AUC",testSet:"ta test kuzatuvi",confusion:"Chalkashlik matritsasi · TN / FP / FN / TP",noMissing:"Yetishmayotgan qiymat yo‘q",loading:"Dataset ma’lumotlari yuklanmoqda…",apiUnavailable:"AI xizmati mavjud emas"}
};
let lang=localStorage.getItem("aquasense-language") || "en";
let dataset=null, selected=FEATURES.map(x=>x.key), source="manual", trainedFeatures=null, lastTrainingResult=null, trainedModelKeys=[];
const $=id=>document.getElementById(id);
const tr=k=>TEXT[lang][k]||TEXT.en[k]||k;
const fmt=(n,d=0)=>Number(n).toLocaleString(lang==="uz"?"uz-UZ":"en-US",{maximumFractionDigits:d});
function applyLanguage(){
 document.querySelectorAll("[data-i18n]").forEach(el=>{const k=el.dataset.i18n;if(TEXT[lang][k])el.textContent=TEXT[lang][k]});
 renderFeatureOptions();renderInputs();
 if(lastTrainingResult)renderMetrics(lastTrainingResult);
}
function setStatus(message,ready=false){const el=$("labApiStatus");if(el){el.classList.toggle("ready",ready);el.querySelector("span").textContent=message}}
async function api(path,options={}){const r=await fetch(API+path,{headers:{"Content-Type":"application/json"},...options});const data=await r.json();if(!r.ok)throw new Error(data.detail||"Request failed");return data}
function renderFeatureOptions(){
 const host=$("labFeatureOptions");if(!host)return;
 host.innerHTML=FEATURES.map(f=>`<label class="as-feature-option"><input type="checkbox" value="${f.key}" ${selected.includes(f.key)?"checked":""}><span>${f[lang]}</span></label>`).join("");
 host.querySelectorAll("input").forEach(input=>input.addEventListener("change",()=>{
   if(input.checked&&selected.length>=8){input.checked=false;$("labTrainMessage").textContent=tr("selectError");return}
   selected=input.checked?[...selected,input.value]:selected.filter(x=>x!==input.value);
   $("labSelectedCount").textContent=selected.length;renderInputs();$("labTrainMessage").textContent="";
 }));
 $("labSelectedCount").textContent=selected.length;
}
function renderInputs(){
 const host=$("labInputGrid");if(!host)return;
 const previous=Object.fromEntries([...host.querySelectorAll("input")].map(el=>[el.id,el.value]));
 host.innerHTML=selected.map(key=>{const f=FEATURES.find(x=>x.key===key);return `<div class="as-input-field"><label for="lab-value-${key}">${f[lang]} <span>(${f.unit})</span></label><input id="lab-value-${key}" type="number" step="any" inputmode="decimal" placeholder="${f.hint}" autocomplete="off" value="${previous[`lab-value-${key}`]||""}"><small>${f.hint}</small></div>`}).join("");
}
function renderDataset(data){
 dataset=data;
 $("labDatasetRows").textContent=fmt(data.rows);
 $("labTotalRows").textContent=fmt(data.rows);
 if($("labDatasetDimensions"))$("labDatasetDimensions").textContent=`${fmt(data.rows)} × ${data.columns}`;
 $("labFeatureCount").textContent=data.features.length;
 const yes=data.class_balance.potable,no=data.class_balance.not_potable,total=yes+no;
 $("labPotableCount").textContent=fmt(yes);$("labNonPotableCount").textContent=fmt(no);
 $("labPotableShare").textContent=`${(yes/total*100).toFixed(1)}% ${lang==="uz"?"ulush":"of dataset"}`;
 $("labNonPotableShare").textContent=`${(no/total*100).toFixed(1)}% ${lang==="uz"?"ulush":"of dataset"}`;
 $("labClassPotable").style.width=`${yes/total*100}%`;$("labClassUnsafe").style.width=`${no/total*100}%`;
 $("labPotableLegend").textContent=fmt(yes);$("labUnsafeLegend").textContent=fmt(no);
 $("labMissingInfo").textContent=data.missing_values===0?tr("noMissing"):`${data.missing_values} missing`;
 $("labFeatureStats").innerHTML=FEATURES.map(f=>{const x=data.statistics[f.key];return `<tr><td>${f[lang]}</td><td>${fmt(x.mean,2)} ${f.unit}</td><td>${fmt(x.median,2)}</td><td>${fmt(x.min,2)}</td><td>${fmt(x.max,2)}</td><td>${fmt(x.std,2)}</td></tr>`}).join("");
}
function renderMetrics(result){
 trainedModelKeys=Object.keys(result.metrics||{});
 const modelSelect=$("labModelSelect");if(modelSelect){[...modelSelect.options].forEach(o=>{o.disabled=trainedModelKeys.length>0&&!trainedModelKeys.includes(o.value)});if(modelSelect.selectedOptions[0]?.disabled&&trainedModelKeys.length)modelSelect.value=trainedModelKeys[0];}
 lastTrainingResult=result;
 trainedFeatures=result.features;
 const host=$("labModelResults");
 host.innerHTML=Object.entries(result.metrics).map(([key,m])=>`<article class="as-model-card"><h5>${m.name}</h5><div><div class="as-model-accuracy">${m.accuracy.toFixed(2)}<small>%</small></div><div class="as-acc-track"><i style="width:${Math.min(100,m.accuracy)}%"></i></div></div><div class="as-model-metrics"><span>${tr("precision")}<b>${m.precision.toFixed(1)}%</b></span><span>${tr("recall")}<b>${m.recall.toFixed(1)}%</b></span><span>${tr("f1")}<b>${m.f1.toFixed(1)}%</b></span><span>${tr("auc")}<b>${m.roc_auc==null?"—":m.roc_auc.toFixed(1)+"%"}</b></span></div><div class="as-confusion">${tr("confusion")}<b>${m.confusion_matrix.flat().join(" / ")}</b></div></article>`).join("");
 $("labSplitTag").textContent=`${result.features.length} features · ${result.train_rows}/${result.test_rows}`;
}
async function loadInitial(){
 try{
  const [health,data,summary]=await Promise.all([api("/health"),api("/dataset"),api("/training-summary")]);
  renderDataset(data);if(summary.metrics)renderMetrics(summary);
  setStatus("AI service online · 3 models ready",true);
 }catch(e){setStatus(tr("apiUnavailable"));$("labTrainMessage").textContent=e.message}
}
async function trainModels(){
 if(selected.length<1||selected.length>8){$("labTrainMessage").textContent=tr("selectError");return}
 const btn=$("labTrainBtn");btn.disabled=true;$("labTrainMessage").textContent=tr("training");
 try{const result=await api("/train",{method:"POST",body:JSON.stringify({features:selected})});renderMetrics(result);$("labTrainMessage").textContent=`${tr("trained")} ${result.train_rows} / ${result.test_rows} ${tr("testSet")}.`;setStatus("AI service online · models updated",true);$("labPredictionResult").hidden=true}
 catch(e){$("labTrainMessage").textContent=`${tr("trainError")} ${e.message}`}
 finally{btn.disabled=false}
}
function setSource(next){
 source=next;$("labManualMode").classList.toggle("active",source==="manual");$("labDeviceMode").classList.toggle("active",source==="device");
 $("labDeviceStatus").textContent=source==="manual"?tr("manualHint"):tr("deviceHint");
}
async function importDevice(){
 $("labDeviceStatus").textContent=tr("predicting");
 try{
  const {getLatestSensorData}=await import("../firebase/database.js");
  const data=await getLatestSensorData();
  if(!data)throw new Error("No latest device record");
  const deviceTDS=data.tds??data.tds_ppm??data.TDS_ppm??data.tdsPpm;
  const deviceEC=data.ec??data.ec_uScm??data.conductivity??data.ec_us_cm??data.EC_uScm;
  const map={
   Temperature_C:data.temperature??data.temperatureC??data.Temperature_C,
   TDS_ppm:deviceTDS,
   // Prefer the EC value reported by ESP32; if it is not present, estimate consistently as TDS / 0.65.
   EC_uScm:deviceEC??(Number.isFinite(Number(deviceTDS))?Number(deviceTDS)/0.65:undefined),
   Turbidity_raw:data.turbidityRaw??data.turbidity_raw??data.turbidity??data.Turbidity_raw,
   pH:data.pH??data.ph,
   Hardness_mgL:data.hardness??data.hardness_mgL,
   Chlorine_mgL:data.chlorine??data.chlorine_mgL,
   Nitrate_mgL:data.nitrate??data.nitrate_mgL
  };
  let count=0;selected.forEach(key=>{const v=map[key];const input=$(`lab-value-${key}`);if(input&&v!==null&&v!==undefined&&Number.isFinite(Number(v))){input.value=Number(v);count++}});
  if(!count)throw new Error(tr("noDeviceValues"));
  $("labDeviceStatus").textContent=`${tr("deviceLoaded")} ${count}/${selected.length}`;
 }catch(e){$("labDeviceStatus").textContent=`${tr("deviceError")} ${e.message}`}
}
async function predict(){
 const values={};let invalid=false;
 selected.forEach(key=>{const input=$(`lab-value-${key}`);if(!input||input.value.trim()===""){invalid=true;return}const n=Number(input.value);if(!Number.isFinite(n)){invalid=true;return}values[key]=n});
 if(invalid){$("labPredictMessage").textContent=tr("missingValues");return}
 if(!trainedFeatures||JSON.stringify(trainedFeatures)!==JSON.stringify(selected)){ $("labPredictMessage").textContent=lang==="uz"?"Tanlangan parametrlar bo‘yicha modellarni qayta o‘qiting.":"Train the models using the currently selected parameters first.";return}
 const btn=$("labPredictBtn");btn.disabled=true;$("labPredictMessage").textContent=tr("predicting");
 try{
  const result=await api("/predict",{method:"POST",body:JSON.stringify({model:$("labModelSelect").value,features:selected,values})});
  const potable=result.prediction===1,card=$("labPredictionResult");card.hidden=false;card.classList.toggle("unsafe",!potable);
  $("labResultSymbol").textContent=potable?"✓":"!";
  $("labResultLabel").textContent=potable?tr("potableResult"):tr("unsafeResult");
  $("labResultDetail").textContent=`${result.model} · ${lang==="uz"?"Bashorat sinfi":"Predicted class"}: ${result.label}.`;
  $("labResultConfidence").textContent=`${fmt(result.confidence,1)}%`;
  $("labPredictMessage").textContent="";
 }catch(e){$("labPredictMessage").textContent=`${tr("predictionError")} ${e.message}`}
 finally{btn.disabled=false}
}
document.addEventListener("DOMContentLoaded",()=>{
 applyLanguage();loadInitial();
 $("labTrainBtn")?.addEventListener("click",trainModels);
 $("labSelectAll")?.addEventListener("click",()=>{selected=FEATURES.map(x=>x.key);renderFeatureOptions();renderInputs();$("labTrainMessage").textContent="";});
 $("labClearSelection")?.addEventListener("click",()=>{selected=[];renderFeatureOptions();renderInputs();$("labTrainMessage").textContent=tr("selectError");});
 $("labPredictBtn")?.addEventListener("click",predict);
 $("labManualMode")?.addEventListener("click",()=>setSource("manual"));
 $("labDeviceMode")?.addEventListener("click",()=>{setSource("device");importDevice()});
 // The shared top-bar language selector controls this workspace as well.
 window.addEventListener("aquasense:languagechange",event=>{
   lang=event.detail?.language || "en";
   applyLanguage();
   if(dataset)renderDataset(dataset);
   if(lastTrainingResult)renderMetrics(lastTrainingResult);
   setSource(source);
 });
});
