import {useState, useEffect} from "react"
import{useNavigate, useParams} from "react-router-dom"

import { GetStocks } from "../../services/api/Stocks.api"

import { CreateAnalysis, GetAnalysisByUser, UpdateAnalysis } from "../../services/api/Analysis.api"

import { CreateWatchlist } from "../../services/api/Watchlists.api"

import "../../assets/styles/analysis.css"

const Analysis = ({ user }) => {
    const navigate = useNavigate()
    const {symbol} = useParams()


    const [stock,setStock] =useState(null)
    const [analysis,setAnalysis] = useState(null)
    const [capexFactor, setCapexFactor] = useState(0.5)


const [ownerEarnings, setOwnerEarnings] = useState(0)
const [fairValue10Cap,setFairValue10Cap] = useState(0)
const [percentDifferent,setPercentDifferent] = useState(0)
const [status,setStatus] = useState("fair")
const[watchDecision, setWatchDecision] = useState("Watch")
const [errorMsg, setErrorMsg] = useState("")

// True when the saved stock has everything the 10-cap formula needs
const hasData = (s) =>
  !!s &&
  Number(s.price) > 0 &&
  Number(s.outstandingShares) > 0 &&
  Number.isFinite(Number(s.operatingCashFlow)) &&
  Number.isFinite(Number(s.capitalExpenditure)) &&
  s.operatingCashFlow != null && s.capitalExpenditure != null

const calculationStatus = (percentDifferent) => {
  if (percentDifferent>30) return "undervalued"
  if (percentDifferent< -30) return "overvalued"
  else return "fair"
}

useEffect (()=>{
  const displayStock = async () => {
    try {
      const stocks = await GetStocks()
      const result = stocks.find((ticker)=> (ticker.symbol || "").toUpperCase() === (symbol || "").toUpperCase())
      setStock(result)}
      catch (error) {
        console.log("Failed to load the stock",error)
      }}

      displayStock()
    },[symbol])

useEffect(()=>{ if (!hasData(stock)) return
  const ownerEarnings = Number(stock.operatingCashFlow) - Number(capexFactor) * Math.abs(Number(stock.capitalExpenditure))

  const fairValue10Cap = (ownerEarnings/Number(stock.outstandingShares)) * 10

  const percentDifferent = ((fairValue10Cap - Number(stock.price))/Number(stock.price)) * 100

  setOwnerEarnings(ownerEarnings)
  setFairValue10Cap(fairValue10Cap)
  setPercentDifferent(percentDifferent)
  setStatus(calculationStatus(percentDifferent))
}, [stock,capexFactor])

useEffect(()=> {
  if (!user || !stock) return

  const load = async () => {
    try {
      const list = await GetAnalysisByUser(user.id)
      const exist = list.find((ticker)=> ticker.stockId === stock._id)
      if (exist) {
        setAnalysis(exist)
        setCapexFactor(exist.capexFactor ?? 0.5)
      }
    } catch (error) {
      console.log("Failed to load saved analysis", error)
    }
  }
  load()
},[user,stock])

const addWatchlist = async () => {
  if (!stock) return
  setErrorMsg("")
  try {
    await CreateWatchlist({
      stockId: stock._id,
      decision: watchDecision
    })
    navigate ("/watchlist")
  } catch (error) {
    setErrorMsg(error?.response?.data?.msg || "Could not add to watchlist")
  }
}

const runAnalysis = async ()=> {
  setErrorMsg("")
  try {if (!stock) return

    const factorNumber = Number(capexFactor)

    if(isNaN(factorNumber)=== true || factorNumber < 0) {
      setErrorMsg("Capex factor must be a number of 0 or more")
      return
    }
    if (analysis) {
      const update = await UpdateAnalysis(analysis._id,{
        userId: user.id,
        capexFactor: factorNumber,
      })
      setAnalysis(update)
      setCapexFactor(update.capexFactor)
    } else {
      const create = await CreateAnalysis({
        stockId: stock._id,
        capexFactor: factorNumber
      })
      setAnalysis(create)
      setCapexFactor(create.capexFactor)
    }
  } catch (error) {
    console.log("Analysis Failed", error)
    setErrorMsg(error?.response?.data?.msg || "Analysis failed. Please try again.")
  }
  }

  if (!user) {
    return (
      <div className="analysis">
      <h2> You must signed in </h2>
      <button onClick={()=> navigate ("/signin")}>Sign In </button>
      </div>
    )
  }

  if (!stock) {
    return (
      <div className="analysis">
<h2>Analysis</h2>
<p>Stock not found in the saved list.</p>
<button onClick={()=> navigate ("/stocks")}>Back to stock search  </button>

      </div>

    )
  }

  return (
    <div className="analysis">
      <h1> Analysis: {stock.symbol}</h1>
      <p>{stock.name}</p>

      <div className="analysis-card">
        <h3> Stock fundamentals</h3>
        <p>Market Price: {Number(stock.price)} $ </p>
        <p>Operating Cash Flow: {Number(stock.operatingCashFlow).toLocaleString()} $</p>
        <p>Capital Expenditure: {Number(stock.capitalExpenditure).toLocaleString()} $</p>
        <p>Outstanding Shares: {Number(stock.outstandingShares).toLocaleString()} </p>
      </div>
      {!hasData(stock) && (
        <p className="sa-error" role="alert">
          This stock is missing price, cash flow or share count data, so it can't be valued yet.
        </p>
      )}
      {errorMsg && <p className="sa-error" role="alert">{errorMsg}</p>}
      <div className="analysis-card">
        <h3>Capex Factor</h3>
        <input
        type="number"
        step="0.1"
        value={capexFactor}
        onChange={(e) => setCapexFactor(e.target.value)}
        />
        <button onClick={runAnalysis} disabled={!hasData(stock)}>
          {analysis ? "Update Analysis" : "Run Analysis"}

        </button>
      </div>
      <div className="analysis-card">
        <h3> 10 Cap Calculations</h3>
        <p>Owner Earnings: {ownerEarnings.toLocaleString()} $ </p>
        <p>Fair Value (10 Cap) : {fairValue10Cap.toLocaleString()} $</p>
        <p>% Difference: {percentDifferent} %</p>
        <p>Status: {status} </p>

      </div>
      {analysis && (
        <div className="analysis-card">
          <h3>Latest Analysis </h3>
          <p>capexFactor: {analysis.capexFactor}</p>
          <p>Analysis Market Price: {Number(analysis.analysisPrice)} $</p>
          <p>Fair Value 10 Cap : {Number(analysis.fairValue10Cap)} $</p>
          <p>% Difference: {Number(analysis.percentDifferent)} %</p>
          <p>status: {analysis.status}</p>
    </div>
      )}
       <div className="analysis-card">
        <h3> Add to Watchlist </h3>
        <select
     value={watchDecision}
     onChange={(e)=> setWatchDecision(e.target.value)}>

      <option value="Watch">Watch</option>
      <option value="Buy">Buy</option>
      <option value="Sell">Sell</option>
     </select>

    <button onClick={addWatchlist}>
      Add to Watchlist
    </button>
</div>
      <button onClick={()=> navigate ("/stocks")}>Back to Stocks </button>
      </div>
  )
}
  export default Analysis
