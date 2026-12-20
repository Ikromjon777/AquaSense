from api.main import train_all, FEATURES, load_dataset
if __name__ == "__main__":
    df=load_dataset()
    print(f"Dataset: {len(df)} rows, {len(df.columns)} columns")
    print("Class distribution:", df["Potability"].value_counts().to_dict())
    result=train_all(FEATURES, persist=True)
    for key, m in result["metrics"].items():
        print(f'{m["name"]}: Accuracy={m["accuracy"]:.2f}% | Precision={m["precision"]:.2f}% | Recall={m["recall"]:.2f}% | F1={m["f1"]:.2f}% | ROC-AUC={m["roc_auc"]}%')
