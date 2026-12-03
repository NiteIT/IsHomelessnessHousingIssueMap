import pandas as pd

costOfLiving = pd.read_csv("costOfLivingUS2023(kaggle).csv")
PITCountsByState = pd.read_csv("2023-PIT-Counts-by-State(USHUD).csv",  thousands=",", na_values=" ")
 #dataset list numbers as "2,234" and some rows don't have anything
statePopEstimates = pd.read_csv("StatePopulationEstimates07-01-2023(UScensus).csv")

#print(costOfLiving.shape, PITCountsByState.shape, statePopEstimates.shape) #col and row check
#print(PITCountsByState["Overall Homeless"].dtype) #check if read properly

NameStateToShort = { #conversion dictionary
    "Alabama": "AL",
    "Alaska": "AK",
    "Arizona": "AZ",
    "Arkansas": "AR",
    "California": "CA",
    "Colorado": "CO",
    "Connecticut": "CT",
    "Delaware": "DE",
    "District of Columbia": "DC",
    "Florida": "FL",
    "Georgia": "GA",
    "Hawaii": "HI",
    "Idaho": "ID",
    "Illinois": "IL",
    "Indiana": "IN",
    "Iowa": "IA",
    "Kansas": "KS",
    "Kentucky": "KY",
    "Louisiana": "LA",
    "Maine": "ME",
    "Maryland": "MD",
    "Massachusetts": "MA",
    "Michigan": "MI",
    "Minnesota": "MN",
    "Mississippi": "MS",
    "Missouri": "MO",
    "Montana": "MT",
    "Nebraska": "NE",
    "Nevada": "NV",
    "New Hampshire": "NH",
    "New Jersey": "NJ",
    "New Mexico": "NM",
    "New York": "NY",
    "North Carolina": "NC",
    "North Dakota": "ND",
    "Ohio": "OH",
    "Oklahoma": "OK",
    "Oregon": "OR",
    "Pennsylvania": "PA",
    "Rhode Island": "RI",
    "South Carolina": "SC",
    "South Dakota": "SD",
    "Tennessee": "TN",
    "Texas": "TX",
    "Utah": "UT",
    "Vermont": "VT",
    "Virginia": "VA",
    "Washington": "WA",
    "West Virginia": "WV",
    "Wisconsin": "WI",
    "Wyoming": "WY"
}

statePopEstimates["Abbr"] = statePopEstimates["State"].map(NameStateToShort)   # map full state names to abbreviations
statePopEstimates.set_index("Abbr", inplace=True) # set the abbreviation column as the index

#print(statePopEstimates.head()) 

PITCountsByState = PITCountsByState[PITCountsByState["State"].isin(NameStateToShort.values())] 
PITCountsByState = PITCountsByState.set_index("State") # set the state column as the index
PITCountsByState = PITCountsByState[["Overall Homeless"]] # keep only the "Overall Homeless" column
PITCountsByState.columns = ["homeless"] # rename the column to "homeless"
PITCountsByState = PITCountsByState.astype(int) # convert the "homeless" column to integer type

#print(len(PITCountsByState), PITCountsByState.dtypes)



housing = costOfLiving.pivot_table(index="state", columns="family_member_count", values="housing_cost", aggfunc="median")
#median because a couple of counties are very expensive in housing cost
housing.columns = ["housing_" + col for col in housing.columns] #housing cost for each family member count

#print(housing.head())

oneRowPerCounty = costOfLiving.drop_duplicates(["state", "county", "areaname"]) # keep only one row per county
income = oneRowPerCounty.dropna(subset=["median_family_income"]) # drop rows with missing median family income
income = income.groupby("state")["median_family_income"].median() # calculate the median income for each state
income.name = "median_income" # name the column as "median_income"

#print(income.head())

stateData = statePopEstimates.join(PITCountsByState).join(housing).join(income) # combine all the data into one DataFrame

#print(stateData.shape)

stateData["rate"] = stateData["homeless"] / stateData["Population_2023"] * 10000  
# homeless per 10,000 residents

#print(stateData.shape, stateData.isna().sum().sum())

stateData.to_csv("CleanedData.csv") # save the cleaned data to a CSV file

#print(stateData.sort_values("rate", ascending=False).head())