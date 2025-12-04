import pandas as pd
import numpy as np
from pathlib import Path

from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE
from sklearn.impute import SimpleImputer

# Determining the paths of the files
DATASET = Path("Affordable_Housing_Production_by_Project_20250909.csv")
EMBEDDINGS_PATH = Path("embeddings.csv")
EMBEDDINGS_2D_PCA_PATH = Path("embeddings_2d_pca.csv")
EMBEDDINGS_2D_TSNE_PATH = Path("embeddings_2d_tsne.csv")
CLEANED_PATH = Path("housing_clean_for_vis.csv")

# Loading the raw data of the file and clearing for empty spaces
df = pd.read_csv(DATASET)
df.columns = [c.strip() for c in df.columns]

assert "Project ID" in df.columns, "Expected 'Project ID' column"
assert "Program Group" in df.columns, "Expected 'Program Group' column"
assert "Planned Tax Benefit" in df.columns, "Expected 'Planned Tax Benefit' column"

# Parsing the start and completion date
for col in ["Project Start Date", "Project Completion Date"]:
    if col in df.columns:
        df[col] = pd.to_datetime(df[col], errors="coerce")

# Converting the duration in days and months
if {"Project Start Date", "Project Completion Date"}.issubset(df.columns):
    df["durationDays"] = (df["Project Completion Date"] - df["Project Start Date"]).dt.days
    df["durationMonths"] = df["durationDays"] / 30.44
else:
    df["durationDays"] = np.nan
    df["durationMonths"] = np.nan

# Determining the start and completion years
df["startYear"] = df["Project Start Date"].dt.year if "Project Start Date" in df.columns else np.nan
df["completionYear"] = (
    df["Project Completion Date"].dt.year if "Project Completion Date" in df.columns else np.nan
)

# Extracting income columns
income_cols = [
    "Extremely Low Income Units",
    "Very Low Income Units",
    "Low Income Units",
    "Moderate Income Units",
    "Middle Income Units",
    "Other Income Units",
    "Counted Rental Units",
    "Counted Homeownership Units",
    "All Counted Units",
    "Total Units",
    "Senior Units",
]

for col in income_cols:
    if col in df.columns:
        df[col] = pd.to_numeric(df[col], errors="coerce")

def safe_log1p(series: pd.Series) -> pd.Series:
    return np.log1p(series.clip(lower=0))

for col in income_cols:
    if col in df.columns:
        df[f"{col}_log1p"] = safe_log1p(df[col])

bins = [-np.inf, 25, 100, 250, np.inf]
labels = ["Small (≤25)", "Medium (26–100)", "Large (101–250)", "XL (≥251)"]
if "Total Units" in df.columns:
    df["sizeCategory"] = pd.cut(df["Total Units"], bins=bins, labels=labels)
else:
    df["sizeCategory"] = np.nan

# Classifying the Project Type
def classify_project_type(row):
    projectType = str(row.get("projectType", "")).lower()
    taxBenefit = str(row.get("Planned Tax Benefit", "")).lower()

    if any(k in projectType for k in ["small homes", "new construction"]):
        return "New Construction"
    if any(k in projectType for k in ["preservation", "rehab", "rehabilitation"]):
        return "Rehabilitation"
    if "421a" in taxBenefit:
        return "New Construction"
    if any(k in taxBenefit for k in ["article xi", "420c", "udaap"]):
        return "Rehabilitation"
    return "Unknown"

df["projectType"] = df.apply(classify_project_type, axis=1)

id_col = "Project ID"

numeric_features = [
    "durationMonths",
    "startYear",
    "completionYear",
] + [f"{c}_log1p" for c in income_cols if f"{c}_log1p" in df.columns]

categorical_features = [
    "Program Group",
    "Planned Tax Benefit",
    "Prevailing Wage Status",
    "projectType",
    "sizeCategory",
]

feature_df = df[[id_col] + numeric_features + categorical_features].copy()
feature_df = feature_df.dropna(subset=[id_col])

for col in categorical_features:
    if col in feature_df.columns:
        feature_df[col] = feature_df[col].astype(str)
        feature_df.loc[
            feature_df[col].str.lower().isin(["nan", "none", "null", ""]), col
        ] = np.nan

        top_cats = (
            feature_df[col]
                .dropna()
                .value_counts()
                .nlargest(10)
                .index
        )

        def map_cat(x):
            if pd.isna(x):
                return np.nan
            return x if x in top_cats else "Other"

        feature_df[col] = feature_df[col].apply(map_cat)
        feature_df[col] = feature_df[col].fillna("Unknown")

numeric_features_present = [c for c in numeric_features if c in feature_df.columns]
categorical_features_present = [c for c in categorical_features if c in feature_df.columns]

# Creating a pipeline
numeric_transformer = Pipeline(
    steps=[
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ]
)

categorical_transformer = Pipeline(
    steps=[
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
    ]
)

preprocessor = ColumnTransformer(
    transformers=[
        ("num", numeric_transformer, numeric_features_present),
        ("cat", categorical_transformer, categorical_features_present),
    ]
)

X = preprocessor.fit_transform(feature_df)
print("Embedding matrix shape:", X.shape)

# Saving the embeddings
emb_cols = []
emb_cols.extend(numeric_features_present)

ohe = preprocessor.named_transformers_["cat"].named_steps["onehot"]
cat_ohe_features = ohe.get_feature_names_out(categorical_features_present)
emb_cols.extend(cat_ohe_features.tolist())

emb_df = pd.DataFrame(X, columns=emb_cols)
emb_df.insert(0, id_col, feature_df[id_col].values)
emb_df.to_csv(EMBEDDINGS_PATH, index=False)
print(f"Saved embeddings to {EMBEDDINGS_PATH.resolve()}")

# PCA projections
pca = PCA(n_components=2, random_state=42)
X_pca = pca.fit_transform(X)

emb_2d_pca = pd.DataFrame({
    id_col: feature_df[id_col].values,
    "x_pca": X_pca[:, 0],
    "y_pca": X_pca[:, 1],
})
emb_2d_pca.to_csv(EMBEDDINGS_2D_PCA_PATH, index=False)
print(f"Saved PCA 2D embeddings to {EMBEDDINGS_2D_PCA_PATH.resolve()}")

# # T-SNE projections generated for comparison
# tsne = TSNE(
#     n_components=2,
#     perplexity=30,
#     learning_rate="auto",
#     init="random",
#     random_state=42,
# )
# X_tsne = tsne.fit_transform(X)
#
# emb_2d_tsne = pd.DataFrame({
#     id_col: feature_df[id_col].values,
#     "x_tsne": X_tsne[:, 0],
#     "y_tsne": X_tsne[:, 1],
# })
# emb_2d_tsne.to_csv(EMBEDDINGS_2D_TSNE_PATH, index=False)
# print(f"Saved t-SNE 2D embeddings to {EMBEDDINGS_2D_TSNE_PATH.resolve()}")

clean_cols = [
    "Project ID",
    "Project Name",
    "Program Group",
    "Planned Tax Benefit",
    "Prevailing Wage Status",
    "Project Start Date",
    "Project Completion Date",
    "Total Units",
    "Senior Units",
    "durationMonths",
    "startYear",
    "completionYear",
    "sizeCategory",
    "projectType",
] + [c for c in df.columns if c.endswith("_log1p")]

df_clean_for_vis = df[clean_cols].copy()
df_clean_for_vis.to_csv(CLEANED_PATH, index=False)
print(f"Saved cleaned data for visualization to {CLEANED_PATH.resolve()}")