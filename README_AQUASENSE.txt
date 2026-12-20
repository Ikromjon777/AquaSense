AquaSense Professional Enhanced - local run
===================================
1. Install Python 3.10 or newer.
2. Double-click RUN_AquaSense.bat.
3. The launcher installs requirements, trains all three classifiers on the bundled dataset,
   stores the trained pipelines in models/trained_models.joblib, and starts the website.
4. Open http://127.0.0.1:8000 (redirects to the overview dashboard)

Bilingual interface:
- Use the EN / UZ selector in the top application header on every page.
- The selected language is saved in the browser and shared across pages.

Water Quality / AI Laboratory:
- Dataset: data/water_quality_dataset_12000.csv (10,000 observations; 8 input features + target).
- The initial training uses all eight dataset parameters.
- Dataset class balance: 4,947 potable and 5,053 non-potable observations; no missing values.
- In the Water Quality AI Laboratory, select any combination of one to eight parameters and press Train models.
  All three algorithms are re-trained on the same stratified 80/20 split.
- The prediction form supports manual entry and device-assisted entry. Device mode
  imports available ESP32 values from the existing Firebase Realtime Database; fields
  not supplied by the device remain editable and must be completed manually.
- The API is served locally at /api. Interactive API documentation: /docs.

Scientific note:
Predictions represent the model's classification learned from the supplied dataset.
They are not a regulatory certification or a substitute for laboratory analysis.
A model confidence score is not a probability that water is legally safe to drink.
Device measurements should be entered using units and value ranges consistent
with the supplied training dataset. Validate field measurements before drawing
scientific conclusions from model outputs.

Firebase:
The original Firebase project configuration and existing modules are preserved.
Device import requires the existing Firebase project to be reachable and its access
rules / anonymous authentication to permit reading the latest sensor record.


Baseline model evaluation (all 8 input features; stratified 80/20 split; random_state=42):
- Decision Tree: Accuracy 83.75%, Precision 80.51%, Recall 88.57%, F1 84.35%, ROC-AUC 90.46%
- XGBoost: Accuracy 89.10%, Precision 87.61%, Recall 90.80%, F1 89.18%, ROC-AUC 95.16%
- Neural Network: Accuracy 85.95%, Precision 84.98%, Recall 86.96%, F1 85.96%, ROC-AUC 92.84%


UPDATED DATASET (12000 ROWS)
--------------------------
The application now trains on data/water_quality_dataset_12000.csv (12,000 rows, eight sensor/chemistry predictors and Potability target).
Train the models from the Water Quality page using the selected 1-8 features. After training, choose Decision Tree, XGBoost, or Neural Network in the sample-assessment model dropdown to run a prediction with that classifier. All page footers share a centered, consistent layout.
